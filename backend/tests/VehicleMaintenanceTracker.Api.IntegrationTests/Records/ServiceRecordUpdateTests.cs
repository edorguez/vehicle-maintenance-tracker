using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordUpdateTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Update_ReplacesEveryFieldAndKeepsTheRecordIdentity()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);
        var performedOn = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-3);

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(
                ("performedOn", performedOn),
                ("mileage", 52_400),
                ("title", "  Front brake pads "),
                ("category", "Maintenance"),
                ("cost", 89.50m),
                ("shop", " "),
                ("notes", ""),
                ("componentKeys", new[] { "brakes", "engine-oil" })));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);

        Assert.Equal(created.Id, record.Id);
        Assert.True(
            Math.Abs((record.CreatedAt - created.CreatedAt).TotalMilliseconds) < 1);
        Assert.True(record.UpdatedAt >= record.CreatedAt);
        Assert.Equal(performedOn, record.PerformedOn);
        Assert.Equal(52_400, record.Mileage);
        Assert.Equal("Front brake pads", record.Title);
        Assert.Equal("Maintenance", record.Category);
        Assert.Equal(89.50m, record.Cost);
        Assert.Null(record.Shop);
        Assert.Null(record.Notes);
        Assert.Equal(["brakes", "engine-oil"], record.ComponentKeys);
    }

    [Fact]
    public async Task Update_PersistsTheChangeForASubsequentRead()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-read");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        using var update = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(("title", "Oil and filter change"), ("category", "Maintenance")));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        using var read = await ServiceRecordTestClient.GetAsync(client, created.Id);
        var record = await ServiceRecordTestClient.ReadRecordAsync(read);
        Assert.Equal("Oil and filter change", record.Title);
        Assert.Equal("Maintenance", record.Category);
    }

    [Fact]
    public async Task Update_WithInvalidDetails_ReturnsTheSameValidationAsCreate()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-invalid");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        var body = ServiceRecordTestClient.Body(("title", null));
        using var response = await ServiceRecordTestClient.UpdateAsync(client, created.Id, body);

        await AssertValidationErrorAsync(response, "title");

        using var read = await ServiceRecordTestClient.GetAsync(client, created.Id);
        var record = await ServiceRecordTestClient.ReadRecordAsync(read);
        Assert.Equal(created.Title, record.Title);
        Assert.Equal(created.ComponentKeys, record.ComponentKeys);
    }

    [Theory]
    [InlineData("componentKeys", "moon-roof")]
    [InlineData("cost", 1.001)]
    [InlineData("mileage", 2_000_001)]
    public async Task Update_WithInvalidValues_Returns400ForThatField(string field, object value)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-field");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        object normalised = field == "componentKeys" ? new[] { value } : value;
        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body((field, normalised)));

        await AssertValidationErrorAsync(response, field);
    }

    [Fact]
    public async Task Update_WithAnUnknownCategory_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-category");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(("category", "repair")));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Update_WithHigherMileage_RaisesTheVehicleOdometer()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-raise");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(("mileage", 53_000)));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(53_000, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Update_WithLowerMileage_DoesNotLowerTheVehicleOdometer()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-lower");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(client);

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(("mileage", 1_000)));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(52_300, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Update_WithZeroComponents_RemovesThem()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-zero");
        var created = await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("componentKeys", new[] { "tires", "brakes" }));

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            created.Id,
            ServiceRecordTestClient.Body(("componentKeys", Array.Empty<string>())));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);
        Assert.Empty(record.ComponentKeys);

        using var read = await ServiceRecordTestClient.GetAsync(client, created.Id);
        Assert.Empty((await ServiceRecordTestClient.ReadRecordAsync(read)).ComponentKeys);
    }

    [Fact]
    public async Task Update_ForAnUnknownId_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-update-missing");

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            Guid.CreateVersion7(),
            ServiceRecordTestClient.Body());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Update_ForAnotherUsersRecord_Returns404AndLeavesItUnchanged()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(ownerClient, "record-update-owner");
        await ServiceRecordTestClient.RegisterWithVehicleAsync(otherClient, "record-update-other");
        var record = await ServiceRecordTestClient.CreateAndReadAsync(ownerClient);

        using var response = await ServiceRecordTestClient.UpdateAsync(
            otherClient,
            record.Id,
            ServiceRecordTestClient.Body(("title", "Stolen record")));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);

        using var read = await ServiceRecordTestClient.GetAsync(ownerClient, record.Id);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(record.Title, (await ServiceRecordTestClient.ReadRecordAsync(read)).Title);
    }

    [Fact]
    public async Task Update_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "record-update-no-car");

        using var response = await ServiceRecordTestClient.UpdateAsync(
            client,
            Guid.CreateVersion7(),
            ServiceRecordTestClient.Body());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    private static async Task AssertValidationErrorAsync(
        HttpResponseMessage response,
        string field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey(field),
            $"Expected a '{field}' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }
}
