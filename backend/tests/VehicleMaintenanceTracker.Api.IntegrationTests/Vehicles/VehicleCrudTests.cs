using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

[Collection(AuthTestCollection.Name)]
public sealed class VehicleCrudTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Create_WithValidDetails_Returns201AndTheVehicle()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "create");

        using var response = await VehicleTestClient.CreateAsync(
            client, VehicleTestClient.Body());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(VehicleTestClient.Path, response.Headers.Location?.ToString());

        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);

        Assert.NotEqual(Guid.Empty, vehicle.Id);
        Assert.Equal(7, vehicle.Id.Version);
        Assert.Equal("Toyota", vehicle.Make);
        Assert.Equal("Corolla", vehicle.Model);
        Assert.Equal(2019, vehicle.Year);
        Assert.Equal(52_300, vehicle.CurrentMileage);
        Assert.Equal("Daily", vehicle.Nickname);
        Assert.Equal("ABC1234", vehicle.Plate);
        Assert.Equal("1ABCDE4EF5GH67890", vehicle.Vin);
        Assert.Equal("Commute car", vehicle.Notes);
        Assert.Equal(vehicle.CreatedAt, vehicle.UpdatedAt);
    }

    [Fact]
    public async Task Create_TrimsFieldsAndStoresBlankOptionalsAsNull()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "trim");

        using var response = await VehicleTestClient.CreateAsync(
            client,
            VehicleTestClient.Body(
                ("make", "  Toyota "),
                ("model", " Corolla  "),
                ("nickname", " "),
                ("plate", ""),
                ("vin", "   "),
                ("notes", "  ")));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);

        Assert.Equal("Toyota", vehicle.Make);
        Assert.Equal("Corolla", vehicle.Model);
        Assert.Null(vehicle.Nickname);
        Assert.Null(vehicle.Plate);
        Assert.Null(vehicle.Vin);
        Assert.Null(vehicle.Notes);
    }

    [Fact]
    public async Task Get_ReturnsTheSignedInUsersVehicle()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "get");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        var expected = await VehicleTestClient.ReadVehicleAsync(created);

        using var response = await VehicleTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);
        Assert.Equal(expected.Id, vehicle.Id);
        Assert.Equal(expected.Make, vehicle.Make);
        Assert.Equal(expected.CurrentMileage, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task Get_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "no-car");

        using var response = await VehicleTestClient.GetAsync(client);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Create_SecondVehicle_Returns409()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "second");
        using (var first = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        }

        using var second = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("application/problem+json", second.Content.Headers.ContentType?.MediaType);

        var problem = await second.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status409Conflict, problem.Status);
    }

    [Fact]
    public async Task Update_ChangesDetailsAndKeepsTheMileage()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "update");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        var original = await VehicleTestClient.ReadVehicleAsync(created);

        using var response = await VehicleTestClient.UpdateAsync(
            client,
            VehicleTestClient.Body(
                ("make", "Honda"),
                ("model", "Civic"),
                ("year", 2020),
                ("nickname", "Weekend"),
                ("plate", "XYZ9876"),
                ("vin", "2HGFE2F59NH123456"),
                ("notes", "Updated notes"),
                ("currentMileage", 999_999)));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);

        Assert.Equal(original.Id, vehicle.Id);
        Assert.Equal("Honda", vehicle.Make);
        Assert.Equal("Civic", vehicle.Model);
        Assert.Equal(2020, vehicle.Year);
        Assert.Equal("Weekend", vehicle.Nickname);
        Assert.Equal("XYZ9876", vehicle.Plate);
        Assert.Equal("2HGFE2F59NH123456", vehicle.Vin);
        Assert.Equal("Updated notes", vehicle.Notes);
        Assert.Equal(original.CurrentMileage, vehicle.CurrentMileage);
        Timestamps.AssertEqual(original.CreatedAt, vehicle.CreatedAt);
        Assert.True(vehicle.UpdatedAt >= original.UpdatedAt);

        // Re-read so a missing SaveChanges cannot hide behind the tracked response.
        using var persistedResponse = await VehicleTestClient.GetAsync(client);
        var persisted = await VehicleTestClient.ReadVehicleAsync(persistedResponse);

        Assert.Equal("Honda", persisted.Make);
        Assert.Equal("Civic", persisted.Model);
        Assert.Equal(2020, persisted.Year);
        Assert.Equal("Weekend", persisted.Nickname);
        Assert.Equal("XYZ9876", persisted.Plate);
        Assert.Equal("2HGFE2F59NH123456", persisted.Vin);
        Assert.Equal("Updated notes", persisted.Notes);
        Assert.Equal(original.CurrentMileage, persisted.CurrentMileage);
    }

    [Fact]
    public async Task Update_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "update-missing");

        using var response = await VehicleTestClient.UpdateAsync(client, VehicleTestClient.Body());

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Create_IgnoresAnOwnerIdSentByTheClient()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(ownerClient, "owner");
        var otherUserId = await VehicleTestClient.RegisterAsync(otherClient, "other");

        using var created = await VehicleTestClient.CreateAsync(
            ownerClient,
            VehicleTestClient.Body(("ownerId", otherUserId)));

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);

        using var ownerVehicle = await VehicleTestClient.GetAsync(ownerClient);
        Assert.Equal(HttpStatusCode.OK, ownerVehicle.StatusCode);

        // The signed-in account still owns the car, not the id in the body.
        using var otherVehicle = await VehicleTestClient.GetAsync(otherClient);
        Assert.Equal(HttpStatusCode.NotFound, otherVehicle.StatusCode);
    }

    [Fact]
    public async Task Create_WithoutMake_ReturnsValidationProblemForMake()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "no-make");

        using var response = await VehicleTestClient.CreateAsync(
            client, VehicleTestClient.Body(("make", " ")));

        await AssertValidationErrorAsync(response, "make");
    }

    [Fact]
    public async Task Create_WithoutMileage_ReturnsValidationProblemForCurrentMileage()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "no-mileage");

        var body = VehicleTestClient.Body();
        body.Remove("currentMileage");

        using var response = await VehicleTestClient.CreateAsync(client, body);

        await AssertValidationErrorAsync(response, "currentMileage");
    }

    [Fact]
    public async Task Create_WithYearAfterUtcNextYear_ReturnsValidationProblemForYear()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "future-year");

        using var response = await VehicleTestClient.CreateAsync(
            client, VehicleTestClient.Body(("year", DateTime.UtcNow.Year + 2)));

        await AssertValidationErrorAsync(response, "year");
    }

    [Fact]
    public async Task Create_WithMalformedVin_ReturnsValidationProblemForVin()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "bad-vin");

        using var response = await VehicleTestClient.CreateAsync(
            client, VehicleTestClient.Body(("vin", "1ABCDE4EF5GI67890")));

        await AssertValidationErrorAsync(response, "vin");
    }

    [Fact]
    public async Task Create_WithNegativeMileage_ReturnsValidationProblemForCurrentMileage()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "negative-mileage");

        using var response = await VehicleTestClient.CreateAsync(
            client, VehicleTestClient.Body(("currentMileage", -1)));

        await AssertValidationErrorAsync(response, "currentMileage");
    }

    [Fact]
    public async Task Update_WithInvalidDetails_ReturnsValidationProblemAndLeavesTheVehicleUnchanged()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "invalid-update");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        var original = await VehicleTestClient.ReadVehicleAsync(created);

        using var response = await VehicleTestClient.UpdateAsync(
            client, VehicleTestClient.Body(("year", 1949)));

        await AssertValidationErrorAsync(response, "year");

        using var get = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(get);
        Assert.Equal(original.Make, vehicle.Make);
        Assert.Equal(original.Year, vehicle.Year);
    }

    [Fact]
    public async Task UpdateOdometer_ReplacesTheReadingAndPersistsIt()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        var original = await VehicleTestClient.ReadVehicleAsync(created);

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 54_100 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);
        Assert.Equal(54_100, vehicle.CurrentMileage);
        Assert.Equal(original.Id, vehicle.Id);
        Assert.Equal(original.Make, vehicle.Make);
        Assert.True(vehicle.UpdatedAt >= original.UpdatedAt);

        using var persistedResponse = await VehicleTestClient.GetAsync(client);
        var persisted = await VehicleTestClient.ReadVehicleAsync(persistedResponse);
        Assert.Equal(54_100, persisted.CurrentMileage);
    }

    [Fact]
    public async Task UpdateOdometer_CanLowerTheReadingWhenNoRecordsExist()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-lower");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 51_000 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);
        Assert.Equal(51_000, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task UpdateOdometer_BelowTheHighestRecordMileage_ReturnsValidationProblemForMileage()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-floor");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("mileage", 46_200),
            ("performedOn", DateOnly.FromDateTime(DateTime.UtcNow).AddMonths(-1)),
            ("componentKeys", new[] { "tires" }));

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 46_199 });

        await AssertValidationErrorAsync(response, "mileage");
        Assert.Contains(
            "46,200",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            StringComparison.Ordinal);

        using var get = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(get);
        Assert.Equal(52_300, vehicle.CurrentMileage);
    }

    [Theory]
    [InlineData(46_200)]
    [InlineData(50_000)]
    public async Task UpdateOdometer_AtOrAboveTheHighestRecordMileage_IsAccepted(int mileage)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-floor-ok");
        await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("mileage", 46_200),
            ("performedOn", DateOnly.FromDateTime(DateTime.UtcNow).AddMonths(-1)),
            ("componentKeys", new[] { "tires" }));

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = mileage });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(response);
        Assert.Equal(mileage, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task UpdateOdometer_WithoutMileage_ReturnsValidationProblemForMileage()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-missing");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());

        using var response = await VehicleTestClient.UpdateOdometerAsync(client, new GameObject());

        await AssertValidationErrorAsync(response, "mileage");
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(2_000_001)]
    public async Task UpdateOdometer_OutsideTheAllowedRange_ReturnsValidationProblem(int mileage)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-range");
        using var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = mileage });

        await AssertValidationErrorAsync(response, "mileage");

        using var get = await VehicleTestClient.GetAsync(client);
        var vehicle = await VehicleTestClient.ReadVehicleAsync(get);
        Assert.Equal(52_300, vehicle.CurrentMileage);
    }

    [Fact]
    public async Task UpdateOdometer_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "odometer-nocar");

        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 54_100 });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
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
