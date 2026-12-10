using System.Globalization;
using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Renewals;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Stats;

/// <summary>
/// docs/api.md: GET /stats/costs returns all-time and last-12-calendar-month
/// service-record spending, by category and by month.
/// </summary>
[Collection(AuthTestCollection.Name)]
public sealed class CostStatsApiTests(AuthDatabaseFixture database)
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    private static DateOnly CurrentMonth => new(Today.Year, Today.Month, 1);

    [Fact]
    public async Task GetCosts_WithEmptyHistory_ReturnsTwelveZeroMonthsAndZeroTotals()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "stats-empty");

        using var response = await CostStatsTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var stats = await CostStatsTestClient.ReadAsync(response);

        Assert.Equal(0m, stats.TotalAllTime);
        Assert.Equal(0m, stats.TotalLast12Months);
        Assert.Equal(0, stats.RecordCount);

        Assert.Equal(
            new[] { "Maintenance", "Repair", "Inspection", "Upgrade", "Cosmetic", "Other" },
            stats.ByCategory.Select(category => category.Category).ToArray());
        Assert.All(stats.ByCategory, category => Assert.Equal(0m, category.Total));

        Assert.Equal(ExpectedMonths(), stats.ByMonth.Select(month => month.Month).ToArray());
        Assert.All(stats.ByMonth, month => Assert.Equal(0m, month.Total));
    }

    [Fact]
    public async Task GetCosts_ReturnsTwelveChronologicalBucketsIncludingZeros()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "stats-buckets");

        await CreateAsync(client, cost: 100m, performedOn: Today);
        await CreateAsync(client, cost: 20m, performedOn: Today.AddMonths(-11));
        await CreateAsync(client, cost: 5m, performedOn: Today.AddMonths(-12));
        await CreateAsync(client, cost: 7m, performedOn: Today.AddMonths(-13));

        using var response = await CostStatsTestClient.GetAsync(client);

        var stats = await CostStatsTestClient.ReadAsync(response);

        Assert.Equal(ExpectedMonths(), stats.ByMonth.Select(month => month.Month).ToArray());
        Assert.Equal(CurrentMonth, WindowMonths()[^1]);
        Assert.Equal(CurrentMonth.AddMonths(-11), WindowMonths()[0]);

        Assert.Equal(
            new[] { 20m, 0m, 0m, 0m, 0m, 0m, 0m, 0m, 0m, 0m, 0m, 100m },
            stats.ByMonth.Select(month => month.Total).ToArray());

        // The record exactly 12 months old stays in the all-time total but is
        // outside the 12-month window.
        Assert.Equal(132m, stats.TotalAllTime);
        Assert.Equal(120m, stats.TotalLast12Months);
        Assert.Equal(4, stats.RecordCount);
        Assert.Equal(stats.ByMonth.Sum(month => month.Total), stats.TotalLast12Months);
    }

    [Fact]
    public async Task GetCosts_SumsEveryCategoryAndReturnsZeroCategoriesToo()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "stats-categories");

        await CreateAsync(client, cost: 10m, category: "Maintenance");
        await CreateAsync(client, cost: 15m, category: "Repair");
        await CreateAsync(client, cost: 5m, category: "Repair");

        using var response = await CostStatsTestClient.GetAsync(client);

        var stats = await CostStatsTestClient.ReadAsync(response);

        Assert.Equal(
            new (string Category, decimal Total)[]
            {
                ("Maintenance", 10m),
                ("Repair", 20m),
                ("Inspection", 0m),
                ("Upgrade", 0m),
                ("Cosmetic", 0m),
                ("Other", 0m),
            },
            stats.ByCategory.Select(category => (category.Category, category.Total)).ToArray());
        Assert.Equal(30m, stats.TotalAllTime);
        Assert.Equal(30m, stats.TotalLast12Months);
        Assert.Equal(3, stats.RecordCount);
    }

    /// <summary>
    /// docs/api.md: renewal costs are excluded from CostStats. Only service
    /// records contribute, even when renewals with costs exist on the same vehicle.
    /// </summary>
    [Fact]
    public async Task GetCosts_ExcludesRenewalCosts()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "stats-renewals");

        await CreateAsync(client, cost: 100m, category: "Maintenance");

        using (var renewal = await RenewalTestClient.CreateAsync(
            client, RenewalTestClient.Body(("cost", 720.00m))))
        {
            Assert.Equal(HttpStatusCode.Created, renewal.StatusCode);
        }

        using var response = await CostStatsTestClient.GetAsync(client);

        var stats = await CostStatsTestClient.ReadAsync(response);

        Assert.Equal(100m, stats.TotalAllTime);
        Assert.Equal(100m, stats.TotalLast12Months);
        Assert.Equal(1, stats.RecordCount);
    }

    [Fact]
    public async Task GetCosts_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "stats-no-car");

        using var response = await CostStatsTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task GetCosts_WithoutAuthentication_Returns401()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.CreateWithoutCsrf(factory);

        using var response = await CostStatsTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    /// <summary>
    /// The task requires the sums to be aggregated in the database. Calling the
    /// repository directly with command logging shows the SQL: GROUP BY aggregates
    /// and no service-record rows materialised.
    /// </summary>
    [Fact]
    public async Task Repository_LoadAsync_AggregatesWithGroupByInTheDatabase()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var ownerId = await VehicleTestClient.RegisterAsync(client, "stats-sql");

        using (var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        await CreateAsync(client, cost: 42.50m, category: "Maintenance");

        var statements = new List<string>();
        var options = new DbContextOptionsBuilder<VehicleMaintenanceTrackerDbContext>()
            .UseNpgsql(database.ConnectionString)
            .UseSnakeCaseNamingConvention()
            .LogTo(statements.Add, LogLevel.Information)
            .Options;

        await using var context = new VehicleMaintenanceTrackerDbContext(options);
        var source = await new CostStatsRepository(context).LoadAsync(
            ownerId,
            CurrentMonth.AddMonths(-11),
            CurrentMonth.AddMonths(1),
            TestContext.Current.CancellationToken);

        Assert.NotNull(source);
        Assert.Equal(42.50m, source.TotalAllTime);

        // The totals, the category split and the month split each aggregate in
        // SQL. No query selects a raw service-record row.
        Assert.Contains(
            statements,
            line => line.Contains("GROUP BY", StringComparison.OrdinalIgnoreCase)
                && line.Contains("sum(", StringComparison.OrdinalIgnoreCase));
        Assert.True(
            statements.Count(line => line.Contains("GROUP BY", StringComparison.OrdinalIgnoreCase))
                >= 3,
            "Expected the all-time, category and month aggregates to group in SQL.");
        Assert.DoesNotContain(
            statements,
            line => line.Contains("SELECT", StringComparison.OrdinalIgnoreCase)
                && line.Contains("\"title\"", StringComparison.Ordinal));
    }

    private static async Task CreateAsync(
        HttpClient client,
        decimal cost,
        DateOnly? performedOn = null,
        string category = "Maintenance")
    {
        using var response = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("cost", cost),
                ("category", category),
                ("performedOn", performedOn ?? Today)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private static string[] ExpectedMonths() =>
        WindowMonths()
            .Select(month => month.ToString("yyyy-MM", CultureInfo.InvariantCulture))
            .ToArray();

    private static DateOnly[] WindowMonths() =>
        Enumerable.Range(0, 12)
            .Select(index => CurrentMonth.AddMonths(index - 11))
            .ToArray();
}
