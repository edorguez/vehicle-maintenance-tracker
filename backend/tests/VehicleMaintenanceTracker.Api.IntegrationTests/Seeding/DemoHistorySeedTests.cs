using System.Net;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Health;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Seeding;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Seeding;

/// <summary>
/// docs/domain.md: the demo car, ten records and the suspension issue are seeded
/// relative to the seeding day, and the documented statuses must all appear.
/// </summary>
[Collection(AuthTestCollection.Name)]
public sealed class DemoHistorySeedTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Startup_SeedsTheDocumentedCarHistoryAndStatuses()
    {
        var connectionString = await CreateFreshDatabaseAsync();
        using var factory = new TestApiFactory(connectionString, database.KeysPath);

        // Touching Services starts the host: migrations, demo account and history.
        _ = factory.Services;

        using var client = AuthTestClient.Create(factory);
        using (var signIn = await AuthTestClient.DemoSignInAsync(client))
        {
            Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
        }

        using (var vehicleResponse = await VehicleTestClient.GetAsync(client))
        {
            var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
            Assert.Equal("Toyota", vehicle.Make);
            Assert.Equal("Corolla", vehicle.Model);
            Assert.Equal(2019, vehicle.Year);
            Assert.Equal("Daily", vehicle.Nickname);
            Assert.Equal(52_300, vehicle.CurrentMileage);
        }

        using (var listResponse = await ServiceRecordTestClient.ListAsync(
            client, "page=1&pageSize=20"))
        {
            var page = await ServiceRecordTestClient.ReadPageAsync(listResponse);
            Assert.Equal(10, page.Total);
            Assert.Equal(2_147.00m, page.Items.Sum(record => record.Cost));

            var fluids = Assert.Single(
                page.Items,
                record => record.Title.StartsWith("Cooling", StringComparison.Ordinal));
            Assert.Equal(
                new[] { "brake-fluid", "coolant", "transmission-fluid" },
                fluids.ComponentKeys.ToArray());
        }

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        Assert.Equal(52_300, health.CurrentMileage);
        Assert.Equal(new HealthSummaryDto(7, 2, 2, 1, 1), health.Summary);

        (string Key, string Status)[] expected =
        [
            ("suspension", "NeedsRepair"),
            ("tires", "Overdue"),
            ("brake-fluid", "Overdue"),
            ("battery", "DueSoon"),
            ("engine-oil", "DueSoon"),
            ("transmission", "NoData"),
            ("engine", "Good"),
            ("brakes", "Good"),
            ("steering", "Good"),
            ("exhaust", "Good"),
            ("coolant", "Good"),
            ("transmission-fluid", "Good"),
            ("washer-fluid", "Good"),
        ];

        foreach (var (key, status) in expected)
        {
            Assert.Equal(status, HealthApiTestClient.Component(health, key).Status);
        }

        var suspension = HealthApiTestClient.Component(health, "suspension");
        Assert.NotNull(suspension.OpenIssue);
        Assert.Equal("suspension", suspension.OpenIssue.ComponentKey);
        Assert.Equal(
            DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-5),
            suspension.OpenIssue.ReportedOn);
    }

    [Fact]
    public async Task SeedingAgain_DoesNotDuplicateOrResurrectDeletedRecords()
    {
        var connectionString = await CreateFreshDatabaseAsync();
        using var factory = new TestApiFactory(connectionString, database.KeysPath);
        _ = factory.Services;

        using var client = AuthTestClient.Create(factory);
        using (var signIn = await AuthTestClient.DemoSignInAsync(client))
        {
            Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
        }

        await SeedAgainAsync(factory);

        using (var listResponse = await ServiceRecordTestClient.ListAsync(
            client, "page=1&pageSize=20"))
        {
            Assert.Equal(10, (await ServiceRecordTestClient.ReadPageAsync(listResponse)).Total);
        }

        using (var listResponse = await ServiceRecordTestClient.ListAsync(
            client, "page=1&pageSize=20"))
        {
            var page = await ServiceRecordTestClient.ReadPageAsync(listResponse);
            using var deleted = await ServiceRecordTestClient.DeleteAsync(
                client, page.Items[0].Id);
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        await SeedAgainAsync(factory);

        using var afterDeleteResponse = await ServiceRecordTestClient.ListAsync(
            client, "page=1&pageSize=20");
        var afterDelete = await ServiceRecordTestClient.ReadPageAsync(afterDeleteResponse);

        // The car still exists, so the seeder must not recreate the deleted record.
        Assert.Equal(9, afterDelete.Total);
    }

    private static async Task SeedAgainAsync(TestApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        await scope.ServiceProvider
            .GetRequiredService<DemoHistorySeeder>()
            .EnsureSeededHistoryAsync(TestContext.Current.CancellationToken);
    }

    private async Task<string> CreateFreshDatabaseAsync()
    {
        var name = $"demo_history_{Guid.NewGuid():N}";
        var admin = new NpgsqlConnectionStringBuilder(database.ConnectionString)
        {
            Database = "postgres",
        };

        await using (var connection = new NpgsqlConnection(admin.ConnectionString))
        {
            await connection.OpenAsync(TestContext.Current.CancellationToken);
            await using var command = new NpgsqlCommand($"CREATE DATABASE \"{name}\"", connection);
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        }

        return new NpgsqlConnectionStringBuilder(database.ConnectionString)
        {
            Database = name,
        }.ConnectionString;
    }
}
