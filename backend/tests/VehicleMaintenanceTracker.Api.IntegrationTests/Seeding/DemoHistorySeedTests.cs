using System.Net;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Health;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Renewals;
using VehicleMaintenanceTracker.Api.IntegrationTests.Stats;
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
    public async Task Startup_SeedsTheDocumentedRenewalsAndTheirAttentionEntries()
    {
        var connectionString = await CreateFreshDatabaseAsync();
        using var factory = new TestApiFactory(connectionString, database.KeysPath);
        _ = factory.Services;

        using var client = AuthTestClient.Create(factory);
        using (var signIn = await AuthTestClient.DemoSignInAsync(client))
        {
            Assert.Equal(HttpStatusCode.OK, signIn.StatusCode);
        }

        using var renewalsResponse = await RenewalTestClient.ListAsync(client);
        var renewals = await RenewalTestClient.ReadListAsync(renewalsResponse);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // docs/domain.md: Insurance in 21 days, Registration in 210, Inspection
        // 10 days ago, listed soonest expiry first.
        Assert.Equal(
            [("Inspection", -10, "Overdue"), ("Insurance", 21, "DueSoon"), ("Registration", 210, "Good")],
            renewals.Items
                .Select(renewal => (
                    renewal.Type,
                    renewal.ExpiresOn.DayNumber - today.DayNumber,
                    renewal.Status))
                .ToArray());

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var attention = health.Attention.ToList();
        var inspection = attention.FindIndex(
            entry => entry.Kind == "renewal" && entry.Label == "Inspection");
        var insurance = attention.FindIndex(
            entry => entry.Kind == "renewal" && entry.Label == "Insurance");

        // Overdue components come before the expired Inspection renewal, and
        // Due soon components before the Insurance renewal that is due soon.
        Assert.True(inspection > 0);
        Assert.True(attention[..inspection].All(entry => entry.Kind == "component"));
        Assert.DoesNotContain(attention[..inspection], entry => entry.Status == "DueSoon");
        Assert.Equal("Overdue", attention[inspection].Status);
        Assert.True(insurance > inspection);
        Assert.True(attention[(inspection + 1)..insurance].All(entry => entry.Kind == "component" && entry.Status == "DueSoon"));
        Assert.Equal("DueSoon", attention[insurance].Status);

        // A Good renewal never appears in the attention list.
        Assert.DoesNotContain(health.Attention, entry => entry.Label == "Registration");
        Assert.Equal(new HealthSummaryDto(7, 2, 2, 1, 1), health.Summary);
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

        var renewals = await RenewalTestClient.ListRenewalsAsync(client);
        Assert.Equal(3, renewals.Count);
        using (var deletedRenewal = await RenewalTestClient.DeleteAsync(client, renewals[0].Id))
        {
            Assert.Equal(HttpStatusCode.NoContent, deletedRenewal.StatusCode);
        }

        await SeedAgainAsync(factory);

        using var afterDeleteResponse = await ServiceRecordTestClient.ListAsync(
            client, "page=1&pageSize=20");
        var afterDelete = await ServiceRecordTestClient.ReadPageAsync(afterDeleteResponse);

        // The car still exists, so the seeder must not recreate the deleted record.
        Assert.Equal(9, afterDelete.Total);

        // Nor the renewal the demo user deleted: three seeded, two remain.
        Assert.Equal(2, (await RenewalTestClient.ListRenewalsAsync(client)).Count);
    }

    [Fact]
    public async Task GetCosts_ReturnsTheDocumentedDemoTotals()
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

        using var response = await CostStatsTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stats = await CostStatsTestClient.ReadAsync(response);

        // docs/domain.md: all-time = $2,147.00 and the current UTC calendar month
        // plus the previous 11 months = $863.00. The record exactly 12 months old
        // is outside the month window but stays in the all-time total.
        Assert.Equal(2_147.00m, stats.TotalAllTime);
        Assert.Equal(863.00m, stats.TotalLast12Months);
        Assert.Equal(10, stats.RecordCount);
        Assert.Equal(12, stats.ByMonth.Count);
        Assert.Equal(stats.ByMonth.Sum(month => month.Total), stats.TotalLast12Months);
        Assert.Equal(
            new (string Category, decimal Total)[]
            {
                ("Maintenance", 823.00m),
                ("Repair", 994.00m),
                ("Inspection", 25.00m),
                ("Upgrade", 260.00m),
                ("Cosmetic", 45.00m),
                ("Other", 0m),
            },
            stats.ByCategory.Select(category => (category.Category, category.Total)).ToArray());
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
