using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordDeleteTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Delete_RemovesTheRecord()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-delete");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(client);

        using var response = await ServiceRecordTestClient.DeleteAsync(client, record.Id);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var read = await ServiceRecordTestClient.GetAsync(client, record.Id);
        Assert.Equal(HttpStatusCode.NotFound, read.StatusCode);

        using var list = await ServiceRecordTestClient.ListAsync(client);
        Assert.Equal(0, (await ServiceRecordTestClient.ReadPageAsync(list)).Total);
    }

    [Fact]
    public async Task Delete_DoesNotLowerTheVehicleOdometer()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-delete-odometer");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(client, ("mileage", 54_000));

        using var response = await ServiceRecordTestClient.DeleteAsync(client, record.Id);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(54_000, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Delete_ForAnUnknownId_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-delete-missing");

        using var response = await ServiceRecordTestClient.DeleteAsync(client, Guid.CreateVersion7());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Delete_ForAnotherUsersRecord_Returns404AndLeavesItInPlace()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(ownerClient, "record-delete-owner");
        await ServiceRecordTestClient.RegisterWithVehicleAsync(otherClient, "record-delete-other");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(ownerClient);

        using var response = await ServiceRecordTestClient.DeleteAsync(otherClient, record.Id);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        using var read = await ServiceRecordTestClient.GetAsync(ownerClient, record.Id);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
    }

    [Fact]
    public async Task Delete_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "record-delete-no-car");

        using var response = await ServiceRecordTestClient.DeleteAsync(client, Guid.CreateVersion7());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
