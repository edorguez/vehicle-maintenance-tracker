using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordCreateTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Create_WithValidBody_Returns201AndTheRecord()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-create");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);

        Assert.Equal($"{ServiceRecordTestClient.Path}/{record.Id}", response.Headers.Location?.ToString());
        Assert.NotEqual(Guid.Empty, record.Id);
        Assert.Equal(7, record.Id.Version);
        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow), record.PerformedOn);
        Assert.Equal(52_300, record.Mileage);
        Assert.Equal("Tire replacement", record.Title);
        Assert.Equal("Repair", record.Category);
        Assert.Equal(540.00m, record.Cost);
        Assert.Equal("Main Street Tire", record.Shop);
        Assert.Equal("Replaced all four", record.Notes);
        Assert.Equal(["tires"], record.ComponentKeys);
        Assert.Equal(record.CreatedAt, record.UpdatedAt);
    }

    [Fact]
    public async Task Create_WithZeroComponents_Returns201AndAnEmptyList()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-zero");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("title", "Annual state inspection"),
                ("category", "Inspection"),
                ("cost", 25.00m),
                ("componentKeys", Array.Empty<string>())));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);
        Assert.Empty(record.ComponentKeys);
    }

    [Fact]
    public async Task Create_WithHigherMileage_RaisesTheVehicleOdometer()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-raise");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("mileage", 52_500)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(52_500, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Create_WithLowerMileage_DoesNotLowerTheVehicleOdometer()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-lower");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("mileage", 1_000)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(52_300, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Create_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "record-no-car");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Create_TrimsFieldsAndStoresBlankOptionalsAsNull()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-trim");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("title", "  Tire replacement "),
                ("shop", " "),
                ("notes", ""),
                ("componentKeys", new[] { " tires ", "engine-oil" })));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var record = await ServiceRecordTestClient.ReadRecordAsync(response);

        Assert.Equal("Tire replacement", record.Title);
        Assert.Null(record.Shop);
        Assert.Null(record.Notes);
        Assert.Equal(["engine-oil", "tires"], record.ComponentKeys);
    }

    [Fact]
    public async Task Create_AndListReturnComponentKeysInTheSameOrder()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-key-order");

        using var created = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("componentKeys", new[] { "tires", "brakes", "engine-oil" })));

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var createdRecord = await ServiceRecordTestClient.ReadRecordAsync(created);
        Assert.Equal(["brakes", "engine-oil", "tires"], createdRecord.ComponentKeys);

        using var listed = await ServiceRecordTestClient.ListAsync(client);
        var page = await ServiceRecordTestClient.ReadPageAsync(listed);
        Assert.Equal(createdRecord.ComponentKeys, Assert.Single(page.Items).ComponentKeys);
    }

    [Fact]
    public async Task Create_WithoutTitle_ReturnsValidationProblemForTitle()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-no-title");

        var body = ServiceRecordTestClient.Body();
        body.Remove("title");

        using var response = await ServiceRecordTestClient.CreateAsync(client, body);

        await AssertValidationErrorAsync(response, "title");
    }

    [Fact]
    public async Task Create_WithAnUnknownComponentKey_ReturnsValidationProblemForComponentKeys()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-unknown-key");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("componentKeys", new[] { "moon-roof" })));

        await AssertValidationErrorAsync(response, "componentKeys");
    }

    [Fact]
    public async Task Create_WithARepeatedComponentKey_ReturnsValidationProblemForComponentKeys()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-repeat-key");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("componentKeys", new[] { "tires", "tires" })));

        await AssertValidationErrorAsync(response, "componentKeys");
    }

    [Fact]
    public async Task Create_WithADateBeyondUtcTomorrow_ReturnsValidationProblemForPerformedOn()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-future");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("performedOn", DateOnly.FromDateTime(DateTime.UtcNow).AddDays(2))));

        await AssertValidationErrorAsync(response, "performedOn");
    }

    [Fact]
    public async Task Create_WithMoreThanTwoCostDecimals_ReturnsValidationProblemForCost()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-cost");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("cost", 1.001m)));

        await AssertValidationErrorAsync(response, "cost");
    }

    [Fact]
    public async Task Create_WithAnUnknownCategory_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-category");

        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("category", "repair")));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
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
