using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordReadTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Get_ReturnsTheRecordWithItsComponents()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-get");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("componentKeys", new[] { "tires", "brakes" }));

        using var response = await ServiceRecordTestClient.GetAsync(client, created.Id);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);
        Assert.Equal(created.Id, record.Id);
        Assert.Equal(created.PerformedOn, record.PerformedOn);
        Assert.Equal(created.Mileage, record.Mileage);
        Assert.Equal(created.Title, record.Title);
        Assert.Equal(created.Category, record.Category);
        Assert.Equal(created.Cost, record.Cost);
        Assert.Equal(created.Shop, record.Shop);
        Assert.Equal(created.Notes, record.Notes);
        Assert.Equal(
            new HashSet<string>(["tires", "brakes"], StringComparer.Ordinal),
            record.ComponentKeys.ToHashSet(StringComparer.Ordinal));
        Timestamps.AssertEqual(created.CreatedAt, record.CreatedAt);
        Timestamps.AssertEqual(created.UpdatedAt, record.UpdatedAt);
    }

    [Fact]
    public async Task Get_ForAnUnknownId_Returns404ProblemDetails()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-get-missing");

        using var response = await ServiceRecordTestClient.GetAsync(client, Guid.CreateVersion7());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Get_ForAnotherUsersRecord_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(ownerClient, "record-get-owner");
        await ServiceRecordTestClient.RegisterWithVehicleAsync(otherClient, "record-get-other");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(ownerClient);

        using var response = await ServiceRecordTestClient.GetAsync(otherClient, record.Id);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Get_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "record-get-no-car");

        using var response = await ServiceRecordTestClient.GetAsync(client, Guid.CreateVersion7());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
