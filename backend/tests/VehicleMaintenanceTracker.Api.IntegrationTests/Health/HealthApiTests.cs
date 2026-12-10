using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Health;

[Collection(AuthTestCollection.Name)]
public sealed class HealthApiTests(AuthDatabaseFixture database)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task Health_WhenSignedOut_Returns401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await HealthApiTestClient.GetHealthAsync(client);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False((int)response.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task Health_WithoutAVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "health-no-vehicle");

        using var response = await HealthApiTestClient.GetHealthAsync(client);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Health_WithNoRecords_ReportsNoDataForEveryTrackedComponent()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "health-empty");

        using var response = await HealthApiTestClient.GetHealthAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var health = await HealthApiTestClient.ReadHealthAsync(response);

        Assert.Equal(52_300, health.CurrentMileage);
        Assert.Equal(16, health.Components.Count);
        Assert.Equal(new HealthSummaryDto(0, 0, 0, 0, 13), health.Summary);
        Assert.Empty(health.Attention);

        var tires = HealthApiTestClient.Component(health, "tires");
        Assert.Equal("Tires and wheels", tires.Name);
        Assert.Equal("part", tires.Group);
        Assert.Equal("NoData", tires.Status);
        Assert.Null(tires.LifeRemaining);
        Assert.Null(tires.LastServicedOn);
        Assert.Equal(6_000, tires.IntervalMiles);
        Assert.Equal(6, tires.IntervalMonths);
        Assert.False(tires.IsCustomInterval);
        Assert.Equal(0m, tires.TotalSpent);
        Assert.Null(tires.OpenIssue);

        var battery = HealthApiTestClient.Component(health, "battery");
        Assert.Null(battery.IntervalMiles);
        Assert.Equal(48, battery.IntervalMonths);

        var seats = HealthApiTestClient.Component(health, "seats");
        Assert.Equal("untracked", seats.Group);
        Assert.Null(seats.Status);
        Assert.Null(seats.LifeRemaining);
        Assert.Null(seats.IntervalMiles);
        Assert.Null(seats.IntervalMonths);
    }

    [Fact]
    public async Task Health_UsesTheLatestServicePointAndCountsSpendIncludingTheComponent()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "health-totals");

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-2)),
            ("mileage", 40_000),
            ("cost", 50.00m),
            ("componentKeys", new[] { "tires" }));
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 52_300),
            ("cost", 540.00m),
            ("componentKeys", new[] { "tires" }));
        var twoMonthsAgo = Today.AddMonths(-2);
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", twoMonthsAgo),
            ("mileage", 40_000),
            ("cost", 100.00m),
            ("componentKeys", new[] { "tires", "brakes" }));

        using var response = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(response);

        var tires = HealthApiTestClient.Component(health, "tires");
        Assert.Equal("Good", tires.Status);
        Assert.Equal(Today, tires.LastServicedOn);
        Assert.Equal(52_300, tires.LastServicedMileage);
        Assert.Equal(690.00m, tires.TotalSpent);

        var brakes = HealthApiTestClient.Component(health, "brakes");
        Assert.Equal(100.00m, brakes.TotalSpent);
        Assert.Equal(twoMonthsAgo.AddMonths(36), brakes.DueOn);
    }

    [Fact]
    public async Task Health_CalculatesStatusesAndOrdersAttention()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "health-statuses");

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 52_300),
            ("componentKeys", new[] { "tires" }));
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-5)),
            ("mileage", 50_000),
            ("componentKeys", new[] { "engine-oil" }));
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddYears(-4)),
            ("mileage", 20_000),
            ("componentKeys", new[] { "brakes" }));

        using var issueResponse = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Created, issueResponse.StatusCode);

        using var response = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(response);

        Assert.Equal("Good", HealthApiTestClient.Component(health, "tires").Status);
        Assert.Equal("DueSoon", HealthApiTestClient.Component(health, "engine-oil").Status);
        Assert.Equal("Overdue", HealthApiTestClient.Component(health, "brakes").Status);
        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(health, "suspension").Status);
        Assert.Equal("NoData", HealthApiTestClient.Component(health, "transmission").Status);

        Assert.Equal(new HealthSummaryDto(1, 1, 1, 1, 9), health.Summary);
        Assert.Equal(
            new[]
            {
                new AttentionDto("component", "suspension", "Suspension", "NeedsRepair"),
                new AttentionDto("component", "brakes", "Brakes", "Overdue"),
                new AttentionDto("component", "engine-oil", "Engine oil", "DueSoon"),
            },
            health.Attention.ToArray());
    }

    [Fact]
    public async Task Health_OrdersDueSoonByLifeRemainingThenKeyAndSkipsUntracked()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "health-ordering");

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-11)),
            ("mileage", 45_000),
            ("componentKeys", new[] { "steering" }));
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-5)),
            ("mileage", 50_000),
            ("componentKeys", new[] { "tires", "engine-oil" }));
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 52_300),
            ("componentKeys", new[] { "seats" }));

        using var response = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(response);

        Assert.Equal(
            new[] { "steering", "engine-oil", "tires" },
            health.Attention.Select(item => item.Key).ToArray());
        Assert.All(health.Attention, item => Assert.Equal("DueSoon", item.Status));
        Assert.All(health.Attention, item => Assert.Equal("component", item.Kind));

        var seats = HealthApiTestClient.Component(health, "seats");
        Assert.Null(seats.Status);
        Assert.Equal(Today, seats.LastServicedOn);
    }

    [Fact]
    public async Task Health_ReadsTheSignedInAccountsOwnVehicle()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(ownerClient, "health-owner", currentMileage: 10_000);
        await HealthApiTestClient.RegisterWithVehicleAsync(otherClient, "health-other", currentMileage: 20_000);

        using var ownerResponse = await HealthApiTestClient.GetHealthAsync(ownerClient);
        using var otherResponse = await HealthApiTestClient.GetHealthAsync(otherClient);

        Assert.Equal(10_000, (await HealthApiTestClient.ReadHealthAsync(ownerResponse)).CurrentMileage);
        Assert.Equal(20_000, (await HealthApiTestClient.ReadHealthAsync(otherResponse)).CurrentMileage);
    }
}
