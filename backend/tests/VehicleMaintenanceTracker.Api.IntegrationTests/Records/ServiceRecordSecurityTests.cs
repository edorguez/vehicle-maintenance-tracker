using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordSecurityTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task RecordEndpoints_WhenSignedOut_Return401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var list = await ServiceRecordTestClient.ListAsync(client);
        Assert.Equal(HttpStatusCode.Unauthorized, list.StatusCode);
        Assert.False((int)list.StatusCode is >= 300 and < 400);

        using var create = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, create.StatusCode);
        Assert.False((int)create.StatusCode is >= 300 and < 400);

        var id = Guid.CreateVersion7();

        using var get = await ServiceRecordTestClient.GetAsync(client, id);
        Assert.Equal(HttpStatusCode.Unauthorized, get.StatusCode);
        Assert.False((int)get.StatusCode is >= 300 and < 400);

        using var update = await ServiceRecordTestClient.UpdateAsync(
            client, id, ServiceRecordTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, update.StatusCode);
        Assert.False((int)update.StatusCode is >= 300 and < 400);

        using var delete = await ServiceRecordTestClient.DeleteAsync(client, id);
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
        Assert.False((int)delete.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task UpdateAndDelete_WithoutCsrfHeader_Return403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-mutation-csrf");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(client);
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var update = await ServiceRecordTestClient.UpdateAsync(
            client, record.Id, ServiceRecordTestClient.Body());
        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);
        Assert.Equal("application/problem+json", update.Content.Headers.ContentType?.MediaType);

        using var delete = await ServiceRecordTestClient.DeleteAsync(client, record.Id);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal("application/problem+json", delete.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Create_WithoutCsrfHeader_Returns403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-csrf");
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Create_IgnoresAVehicleIdOrOwnerIdSentByTheClient()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(ownerClient, "record-owner-id");
        await ServiceRecordTestClient.RegisterWithVehicleAsync(otherClient, "record-other-id");

        using var response = await ServiceRecordTestClient.CreateAsync(
            ownerClient,
            ServiceRecordTestClient.Body(
                ("vehicleId", Guid.CreateVersion7()),
                ("ownerId", Guid.CreateVersion7())));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var ownerList = await ServiceRecordTestClient.ListAsync(ownerClient);
        Assert.Equal(1, (await ServiceRecordTestClient.ReadPageAsync(ownerList)).Total);

        using var otherList = await ServiceRecordTestClient.ListAsync(otherClient);
        Assert.Equal(0, (await ServiceRecordTestClient.ReadPageAsync(otherList)).Total);
    }
}
