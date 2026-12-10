using System.Net;
using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

[Collection(AuthTestCollection.Name)]
public sealed class VehicleSecurityTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task VehicleEndpoints_WhenSignedOut_Return401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var get = await VehicleTestClient.GetAsync(client);
        Assert.Equal(HttpStatusCode.Unauthorized, get.StatusCode);
        Assert.False((int)get.StatusCode is >= 300 and < 400);

        using var create = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, create.StatusCode);
        Assert.False((int)create.StatusCode is >= 300 and < 400);

        using var update = await VehicleTestClient.UpdateAsync(client, VehicleTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, update.StatusCode);
        Assert.False((int)update.StatusCode is >= 300 and < 400);

        using var odometer = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 54_100 });
        Assert.Equal(HttpStatusCode.Unauthorized, odometer.StatusCode);
        Assert.False((int)odometer.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task Create_WithoutCsrfHeader_Returns403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "csrf-create");
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var response = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Update_WithoutCsrfHeader_Returns403EvenWhenSignedIn()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "csrf-update");
        using (var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);
        using var response = await VehicleTestClient.UpdateAsync(client, VehicleTestClient.Body());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task UpdateOdometer_WithoutCsrfHeader_Returns403EvenWhenSignedIn()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "csrf-odometer");
        using (var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);
        using var response = await VehicleTestClient.UpdateOdometerAsync(
            client, new GameObject { ["mileage"] = 54_100 });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task AuthMe_ReportsHasVehicleAfterOnboarding()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "has-vehicle");

        using (var before = await client.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken))
        {
            Assert.False((await AuthTestClient.ReadUserAsync(before)).HasVehicle);
        }

        using (var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        using var after = await client.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);
        Assert.True((await AuthTestClient.ReadUserAsync(after)).HasVehicle);
    }

    [Fact]
    public async Task LoginAfterOnboarding_ReportsHasVehicle()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        var email = $"login-vehicle-{Guid.NewGuid():N}@example.com";
        using var client = AuthTestClient.Create(factory);

        using (var registration = await AuthTestClient.RegisterAsync(client, email))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        using (var created = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body()))
        {
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        }

        using var login = await AuthTestClient.LoginAsync(client, email);

        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        Assert.True((await AuthTestClient.ReadUserAsync(login)).HasVehicle);
    }
}
