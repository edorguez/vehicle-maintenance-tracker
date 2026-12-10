using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Health;

/// <summary>
/// docs/api.md and docs/domain.md: US-10 tunes a tracked component's interval
/// and resets both catalog defaults. Only tracked keys are accepted.
/// </summary>
[Collection(AuthTestCollection.Name)]
public sealed class IntervalApiTests(AuthDatabaseFixture database)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task SetInterval_ChangesTheStatusImmediately()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-immediate");

        // 2,300 miles since the tires were serviced is 38% of the 6,000 default.
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 50_000),
            ("componentKeys", new[] { "tires" }));

        using (var beforeResponse = await HealthApiTestClient.GetHealthAsync(client))
        {
            var before = await HealthApiTestClient.ReadHealthAsync(beforeResponse);
            Assert.Equal("Good", HealthApiTestClient.Component(before, "tires").Status);
        }

        using var response = await HealthApiTestClient.SetIntervalAsync(
            client, "tires", intervalMiles: 1_000, intervalMonths: null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var tires = await HealthApiTestClient.ReadComponentAsync(response);

        // The reply is the recalculated component, not a copy of the request.
        Assert.Equal("tires", tires.Key);
        Assert.Equal(1_000, tires.IntervalMiles);
        Assert.Null(tires.IntervalMonths);
        Assert.True(tires.IsCustomInterval);
        Assert.Equal("Overdue", tires.Status);
        Assert.Equal(50_000, tires.LastServicedMileage);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        Assert.Equal("Overdue", HealthApiTestClient.Component(health, "tires").Status);
        Assert.Contains(
            health.Attention,
            item => item.Kind == "component" && item.Key == "tires" && item.Status == "Overdue");
    }

    [Fact]
    public async Task SetInterval_WithOnlyMonths_DisablesTheMileDimension()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-months");

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-5)),
            ("mileage", 50_000),
            ("componentKeys", new[] { "battery" }));

        using var response = await HealthApiTestClient.SetIntervalAsync(
            client, "battery", intervalMiles: null, intervalMonths: 6);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var battery = await HealthApiTestClient.ReadComponentAsync(response);

        Assert.Null(battery.IntervalMiles);
        Assert.Equal(6, battery.IntervalMonths);
        Assert.True(battery.IsCustomInterval);
        Assert.Null(battery.DueAtMileage);
        Assert.Equal(Today.AddMonths(-5).AddMonths(6), battery.DueOn);
        // Five of six months elapsed: the battery is due soon on time alone.
        Assert.Equal("DueSoon", battery.Status);
    }

    [Fact]
    public async Task SetInterval_ReplacesBothDimensionsOfAnExistingOverride()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-replace");

        using (var first = await HealthApiTestClient.SetIntervalAsync(client, "tires", 5_000, 6))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var second = await HealthApiTestClient.SetIntervalAsync(client, "tires", null, 24);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);

        var tires = await HealthApiTestClient.ReadComponentAsync(second);
        Assert.Null(tires.IntervalMiles);
        Assert.Equal(24, tires.IntervalMonths);
        Assert.True(tires.IsCustomInterval);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var persisted = HealthApiTestClient.Component(health, "tires");

        Assert.Null(persisted.IntervalMiles);
        Assert.Equal(24, persisted.IntervalMonths);
    }

    [Fact]
    public async Task SetInterval_ForAnUntrackedComponent_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-untracked");

        using var response = await HealthApiTestClient.SetIntervalAsync(client, "seats", 5_000, 6);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains(
            "tracked",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task SetInterval_ForAnUnknownComponent_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-unknown");

        using var response = await HealthApiTestClient.SetIntervalAsync(
            client, "flux-capacitor", 5_000, 6);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(
            "flux-capacitor",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task SetInterval_WithNoDimension_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-empty");

        using var response = await HealthApiTestClient.SetIntervalAsync(client, "tires", null, null);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await AssertErrorAsync(response, "interval");
    }

    [Theory]
    [InlineData(499, null, "intervalMiles")]
    [InlineData(200_001, null, "intervalMiles")]
    [InlineData(null, 0, "intervalMonths")]
    [InlineData(null, 121, "intervalMonths")]
    public async Task SetInterval_OutsideTheAllowedRange_Returns400(
        int? miles,
        int? months,
        string field)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-range");

        using var response = await HealthApiTestClient.SetIntervalAsync(
            client, "tires", miles, months);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await AssertErrorAsync(response, field);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var tires = HealthApiTestClient.Component(health, "tires");
        Assert.Equal(6_000, tires.IntervalMiles);
        Assert.Equal(6, tires.IntervalMonths);
        Assert.False(tires.IsCustomInterval);
    }

    [Fact]
    public async Task ResetInterval_RestoresBothCatalogDefaults()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-reset");

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 50_000),
            ("componentKeys", new[] { "tires" }));

        using (var custom = await HealthApiTestClient.SetIntervalAsync(client, "tires", 1_000, null))
        {
            Assert.Equal(HttpStatusCode.OK, custom.StatusCode);
        }

        using var reset = await HealthApiTestClient.ResetIntervalAsync(client, "tires");
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var tires = HealthApiTestClient.Component(health, "tires");

        Assert.Equal(6_000, tires.IntervalMiles);
        Assert.Equal(6, tires.IntervalMonths);
        Assert.False(tires.IsCustomInterval);
        // 2,300 of 6,000 miles is healthy again.
        Assert.Equal("Good", tires.Status);
    }

    [Fact]
    public async Task ResetInterval_WhenNoOverrideWasSet_Returns204AndKeepsTheDefaults()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-reset-idempotent");

        using var response = await HealthApiTestClient.ResetIntervalAsync(client, "tires");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var tires = HealthApiTestClient.Component(health, "tires");

        Assert.Equal(6_000, tires.IntervalMiles);
        Assert.Equal(6, tires.IntervalMonths);
        Assert.False(tires.IsCustomInterval);
    }

    [Fact]
    public async Task ResetInterval_ForAnUntrackedComponent_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-reset-untracked");

        using var response = await HealthApiTestClient.ResetIntervalAsync(client, "radio");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await AssertErrorAsync(response, "key");
    }

    [Fact]
    public async Task IntervalEndpoints_WhenSignedOut_Return401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var set = await HealthApiTestClient.SetIntervalAsync(client, "tires", 5_000, 6);
        Assert.Equal(HttpStatusCode.Unauthorized, set.StatusCode);
        Assert.False((int)set.StatusCode is >= 300 and < 400);

        using var reset = await HealthApiTestClient.ResetIntervalAsync(client, "tires");
        Assert.Equal(HttpStatusCode.Unauthorized, reset.StatusCode);
        Assert.False((int)reset.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task IntervalEndpoints_WithoutCsrfHeader_Return403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "interval-csrf");
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var set = await HealthApiTestClient.SetIntervalAsync(client, "tires", 5_000, 6);
        Assert.Equal(HttpStatusCode.Forbidden, set.StatusCode);
        Assert.Equal("application/problem+json", set.Content.Headers.ContentType?.MediaType);

        using var reset = await HealthApiTestClient.ResetIntervalAsync(client, "tires");
        Assert.Equal(HttpStatusCode.Forbidden, reset.StatusCode);
    }

    [Fact]
    public async Task SetInterval_WithoutAVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "interval-no-car");

        using var set = await HealthApiTestClient.SetIntervalAsync(client, "tires", 5_000, 6);
        Assert.Equal(HttpStatusCode.NotFound, set.StatusCode);

        using var reset = await HealthApiTestClient.ResetIntervalAsync(client, "tires");
        Assert.Equal(HttpStatusCode.NotFound, reset.StatusCode);
    }

    [Fact]
    public async Task SetInterval_TouchesOnlyTheSignedInAccountsCar()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(ownerClient, "interval-owner");
        await HealthApiTestClient.RegisterWithVehicleAsync(otherClient, "interval-other");

        using (var set = await HealthApiTestClient.SetIntervalAsync(ownerClient, "tires", 1_000, null))
        {
            Assert.Equal(HttpStatusCode.OK, set.StatusCode);
        }

        using var otherResponse = await HealthApiTestClient.GetHealthAsync(otherClient);
        var other = await HealthApiTestClient.ReadHealthAsync(otherResponse);
        var otherTires = HealthApiTestClient.Component(other, "tires");

        Assert.Equal(6_000, otherTires.IntervalMiles);
        Assert.Equal(6, otherTires.IntervalMonths);
        Assert.False(otherTires.IsCustomInterval);

        using var ownerResponse = await HealthApiTestClient.GetHealthAsync(ownerClient);
        var owner = await HealthApiTestClient.ReadHealthAsync(ownerResponse);
        Assert.True(HealthApiTestClient.Component(owner, "tires").IsCustomInterval);
    }

    private static async Task AssertErrorAsync(HttpResponseMessage response, string field)
    {
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey(field),
            $"Expected a '{field}' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }
}
