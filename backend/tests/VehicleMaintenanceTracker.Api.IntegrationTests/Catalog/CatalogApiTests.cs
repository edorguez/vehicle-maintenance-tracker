using System.Net;
using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Catalog;

[Collection(AuthTestCollection.Name)]
public sealed class CatalogApiTests(AuthDatabaseFixture database)
{
    private const string Path = "/api/v1/catalog";

    [Fact]
    public async Task Get_WhenSignedOut_Returns401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await client.GetAsync(Path, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False((int)response.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task Get_ReturnsTheFixedCatalogInDocumentedOrder()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        using var registration = await AuthTestClient.RegisterAsync(
            client, $"catalog-{Guid.NewGuid():N}@example.com");
        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);

        using var response = await client.GetAsync(Path, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var catalog = await ReadCatalogAsync(response);

        Assert.Equal(
            [
                "engine",
                "battery",
                "brakes",
                "tires",
                "suspension",
                "steering",
                "transmission",
                "exhaust",
                "engine-oil",
                "coolant",
                "brake-fluid",
                "transmission-fluid",
                "washer-fluid",
                "seats",
                "radio",
                "body",
            ],
            catalog.Items.Select(item => item.Key));

        var tires = catalog.Items.Single(item => item.Key == "tires");
        Assert.Equal(
            new CatalogItemDto("tires", "Tires and wheels", "part", 6_000, 6),
            tires);

        var battery = catalog.Items.Single(item => item.Key == "battery");
        Assert.Null(battery.DefaultIntervalMiles);
        Assert.Equal(48, battery.DefaultIntervalMonths);

        var body = catalog.Items.Single(item => item.Key == "body");
        Assert.Equal(
            new CatalogItemDto("body", "Body and glass", "untracked", null, null),
            body);

        Assert.Equal(13, catalog.Items.Count(item => item.Group is not "untracked"));
        Assert.Equal(3, catalog.Items.Count(item => item.Group is "untracked"));
    }

    private static async Task<CatalogDto> ReadCatalogAsync(HttpResponseMessage response)
    {
        var catalog = await response.Content.ReadFromJsonAsync<CatalogDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(catalog);
        return catalog;
    }

    private sealed record CatalogDto(IReadOnlyList<CatalogItemDto> Items);

    private sealed record CatalogItemDto(
        string Key,
        string Name,
        string Group,
        int? DefaultIntervalMiles,
        int? DefaultIntervalMonths);
}
