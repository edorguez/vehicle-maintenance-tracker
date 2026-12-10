using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Health;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Renewals;

/// <summary>
/// docs/api.md renewals: CRUD, calculated status, ordering, ownership and CSRF.
/// docs/domain.md keeps renewals separate from service records, so an Inspection
/// record never renews an Inspection renewal.
/// </summary>
[Collection(AuthTestCollection.Name)]
public sealed class RenewalApiTests(AuthDatabaseFixture database)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    private static TestApiFactory NewFactory(AuthDatabaseFixture database) =>
        new(database.ConnectionString, database.KeysPath);

    [Fact]
    public async Task CreateRenewal_Returns201WithTheLocationAndCalculatedStatus()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-create");

        using var response = await RenewalTestClient.CreateAsync(
            client,
            RenewalTestClient.Body(("expiresOn", Today.AddDays(21))));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var renewal = await RenewalTestClient.ReadRenewalAsync(response);

        Assert.Equal("Insurance", renewal.Type);
        Assert.Equal("Example Mutual", renewal.Provider);
        Assert.Equal(Today.AddDays(21), renewal.ExpiresOn);
        Assert.Equal(720.00m, renewal.Cost);
        Assert.Equal("Policy 123", renewal.Notes);
        Assert.Equal("DueSoon", renewal.Status);
        Assert.NotEqual(Guid.Empty, renewal.Id);
        Assert.NotNull(response.Headers.Location);
        Assert.EndsWith($"/api/v1/renewals/{renewal.Id}", response.Headers.Location.ToString(), StringComparison.Ordinal);

        var listed = Assert.Single(await RenewalTestClient.ListRenewalsAsync(client));
        Assert.Equal(renewal.Id, listed.Id);
    }

    [Theory]
    [InlineData(-10, "Overdue")]
    [InlineData(0, "DueSoon")]
    [InlineData(30, "DueSoon")]
    [InlineData(31, "Good")]
    [InlineData(210, "Good")]
    public async Task RenewalStatus_IsCalculatedOnReadAtItsBoundaries(
        int daysFromToday,
        string expectedStatus)
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-status");

        var renewal = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("expiresOn", Today.AddDays(daysFromToday)));

        Assert.Equal(expectedStatus, renewal.Status);

        // Reading it again returns the same calculated value; nothing was stored.
        var listed = Assert.Single(await RenewalTestClient.ListRenewalsAsync(client));
        Assert.Equal(expectedStatus, listed.Status);
    }

    [Fact]
    public async Task ListRenewals_IsSoonestExpiryFirst()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-order");

        var registration = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Registration"),
            ("expiresOn", Today.AddDays(210)));
        var inspection = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Inspection"),
            ("expiresOn", Today.AddDays(-10)));
        var insurance = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Insurance"),
            ("expiresOn", Today.AddDays(21)));

        var renewals = await RenewalTestClient.ListRenewalsAsync(client);

        Assert.Equal(
            [inspection.Id, insurance.Id, registration.Id],
            renewals.Select(renewal => renewal.Id).ToArray());
        Assert.Equal(
            ["Overdue", "DueSoon", "Good"],
            renewals.Select(renewal => renewal.Status).ToArray());
    }

    [Theory]
    [InlineData("type", "insurance")]
    [InlineData("type", "Tax")]
    [InlineData("expiresOn", "1949-12-31")]
    [InlineData("cost", -1)]
    [InlineData("cost", 12.345)]
    public async Task CreateRenewal_WithAnInvalidValue_Returns400(
        string field,
        object? value)
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-invalid");

        using var response = await RenewalTestClient.CreateAsync(
            client,
            RenewalTestClient.Body((field, value)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains(
            field,
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateRenewal_WithAProviderOver160Characters_Returns400()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-long-provider");

        using var response = await RenewalTestClient.CreateAsync(
            client,
            RenewalTestClient.Body(("provider", new string('a', 161))));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains(
            "provider",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken),
            StringComparison.Ordinal);
    }

    [Fact]
    public async Task CreateRenewal_WithoutAnExpiryDate_Returns400()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-no-expiry");

        using var response = await RenewalTestClient.CreateAsync(
            client,
            RenewalTestClient.Body(("expiresOn", null)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task UpdateRenewal_ReplacesTheDocumentAndRecalculatesTheStatus()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-update");

        var renewal = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("expiresOn", Today.AddDays(21)));

        using var response = await RenewalTestClient.UpdateAsync(
            client,
            renewal.Id,
            RenewalTestClient.Body(
                ("type", "Registration"),
                ("provider", "State DMV"),
                ("expiresOn", Today.AddDays(-1)),
                ("cost", null),
                ("notes", null)));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var updated = await RenewalTestClient.ReadRenewalAsync(response);

        Assert.Equal(renewal.Id, updated.Id);
        // Same 100 ns versus microsecond round trip as the inspection record test.
        Timestamps.AssertEqual(renewal.CreatedAt, updated.CreatedAt);
        Assert.Equal("Registration", updated.Type);
        Assert.Equal("State DMV", updated.Provider);
        Assert.Equal(Today.AddDays(-1), updated.ExpiresOn);
        Assert.Null(updated.Cost);
        Assert.Null(updated.Notes);
        Assert.Equal("Overdue", updated.Status);
    }

    [Fact]
    public async Task UpdateRenewal_WithInvalidInput_Returns400AndKeepsTheStoredDocument()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-update-invalid");

        var renewal = await RenewalTestClient.CreateAndReadAsync(client);

        using var response = await RenewalTestClient.UpdateAsync(
            client,
            renewal.Id,
            RenewalTestClient.Body(("cost", -5)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var stillThere = Assert.Single(await RenewalTestClient.ListRenewalsAsync(client));
        Assert.Equal(renewal.ExpiresOn, stillThere.ExpiresOn);
        Assert.Equal(renewal.Cost, stillThere.Cost);
    }

    [Fact]
    public async Task UpdateRenewal_ForAnotherUsersRenewal_Returns404()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(ownerClient, "renewal-owner");
        await RenewalTestClient.RegisterWithVehicleAsync(otherClient, "renewal-other");

        var renewal = await RenewalTestClient.CreateAndReadAsync(ownerClient);

        using var update = await RenewalTestClient.UpdateAsync(
            otherClient,
            renewal.Id,
            RenewalTestClient.Body(("type", "Inspection")));
        Assert.Equal(HttpStatusCode.NotFound, update.StatusCode);

        using var delete = await RenewalTestClient.DeleteAsync(otherClient, renewal.Id);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);

        var ownerRenewals = await RenewalTestClient.ListRenewalsAsync(ownerClient);
        Assert.Equal("Insurance", Assert.Single(ownerRenewals).Type);
    }

    [Fact]
    public async Task DeleteRenewal_RemovesIt()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-delete");

        var renewal = await RenewalTestClient.CreateAndReadAsync(client);

        using var delete = await RenewalTestClient.DeleteAsync(client, renewal.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Empty(await RenewalTestClient.ListRenewalsAsync(client));

        using var again = await RenewalTestClient.DeleteAsync(client, renewal.Id);
        Assert.Equal(HttpStatusCode.NotFound, again.StatusCode);
    }

    [Fact]
    public async Task RenewalEndpoints_WithoutCsrfHeader_Return403()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await RenewalTestClient.RegisterWithVehicleAsync(client, "renewal-csrf");

        var renewal = await RenewalTestClient.CreateAndReadAsync(client);
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var create = await RenewalTestClient.CreateAsync(client, RenewalTestClient.Body());
        Assert.Equal(HttpStatusCode.Forbidden, create.StatusCode);

        using var update = await RenewalTestClient.UpdateAsync(
            client,
            renewal.Id,
            RenewalTestClient.Body());
        Assert.Equal(HttpStatusCode.Forbidden, update.StatusCode);

        using var delete = await RenewalTestClient.DeleteAsync(client, renewal.Id);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
    }

    [Fact]
    public async Task RenewalEndpoints_WhenSignedOut_Return401WithoutRedirecting()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var list = await RenewalTestClient.ListAsync(client);
        Assert.Equal(HttpStatusCode.Unauthorized, list.StatusCode);
        Assert.False((int)list.StatusCode is >= 300 and < 400);

        using var create = await RenewalTestClient.CreateAsync(client, RenewalTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, create.StatusCode);

        using var update = await RenewalTestClient.UpdateAsync(
            client,
            Guid.CreateVersion7(),
            RenewalTestClient.Body());
        Assert.Equal(HttpStatusCode.Unauthorized, update.StatusCode);

        using var delete = await RenewalTestClient.DeleteAsync(client, Guid.CreateVersion7());
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
    }

    [Fact]
    public async Task RenewalEndpoints_WithoutAVehicle_Return404()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "renewal-no-vehicle");

        using var list = await RenewalTestClient.ListAsync(client);
        Assert.Equal(HttpStatusCode.NotFound, list.StatusCode);

        using var create = await RenewalTestClient.CreateAsync(client, RenewalTestClient.Body());
        Assert.Equal(HttpStatusCode.NotFound, create.StatusCode);
    }

    [Fact]
    public async Task HealthAttention_ListsRenewalsAfterComponentsOfTheSameStatus()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "renewal-attention");

        // A tire rotation six months ago makes tires Overdue on a 6,000 mi / 6 month interval.
        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddMonths(-6)),
            ("mileage", 50_000),
            ("category", "Maintenance"),
            ("componentKeys", new[] { "tires" }));

        var inspection = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Inspection"),
            ("expiresOn", Today.AddDays(-10)));
        var insurance = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Insurance"),
            ("expiresOn", Today.AddDays(21)));
        await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Registration"),
            ("expiresOn", Today.AddDays(210)));

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        // docs/domain.md: Overdue components, then Overdue renewals, then DueSoon
        // components, then DueSoon renewals. A Good renewal never appears.
        Assert.Equal(
            [
                ("component", "tires", "Tires and wheels", "Overdue"),
                ("renewal", inspection.Id.ToString(), "Inspection", "Overdue"),
                ("renewal", insurance.Id.ToString(), "Insurance", "DueSoon"),
            ],
            health.Attention
                .Select(entry => (entry.Kind, entry.Key, entry.Label, entry.Status))
                .ToArray());

        // The summary counts tracked components only, so renewals never change it.
        Assert.Equal(new HealthSummaryDto(0, 0, 1, 0, 12), health.Summary);
    }

    [Fact]
    public async Task HealthAttention_KeepsComponentsAndRenewalsOfOneStatusInDocumentedOrder()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "renewal-attention-order");

        await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        var engineOil = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Other"),
            ("expiresOn", Today.AddDays(30)));
        var insurance = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Insurance"),
            ("expiresOn", Today.AddDays(1)));

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        // NeedsRepair first, then the two DueSoon renewals by nearest expiry.
        Assert.Equal(
            [
                ("component", "suspension", "Suspension", "NeedsRepair"),
                ("renewal", insurance.Id.ToString(), "Insurance", "DueSoon"),
                ("renewal", engineOil.Id.ToString(), "Other", "DueSoon"),
            ],
            health.Attention
                .Select(entry => (entry.Kind, entry.Key, entry.Label, entry.Status))
                .ToArray());
    }

    [Fact]
    public async Task InspectionServiceRecord_DoesNotRenewAnInspectionRenewal()
    {
        using var factory = NewFactory(database);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "renewal-inspection-record");

        var renewal = await RenewalTestClient.CreateAndReadAsync(
            client,
            ("type", "Inspection"),
            ("provider", "State DMV"),
            ("expiresOn", Today.AddDays(10)));

        using var record = await ServiceRecordTestClient.CreateAsync(
            client,
            ServiceRecordTestClient.Body(
                ("performedOn", Today),
                ("mileage", 52_300),
                ("title", "Annual state inspection"),
                ("category", "Inspection"),
                ("cost", 25.00m),
                ("componentKeys", Array.Empty<string>())));
        Assert.Equal(HttpStatusCode.Created, record.StatusCode);

        var afterRecord = Assert.Single(await RenewalTestClient.ListRenewalsAsync(client));

        // docs/domain.md: logging the inspection is not paperwork renewal.
        // The create response carries the in-memory instant with .NET's 100 ns
        // ticks, while the list reads it back through timestamptz, which keeps
        // microseconds only (docs/types/datetime: "1 microsecond"). Compare at
        // that precision, as Timestamps does, so a sub-microsecond truncation is
        // not mistaken for a renewal. A real update moves the instant by far more.
        Assert.Equal(renewal.ExpiresOn, afterRecord.ExpiresOn);
        Assert.Equal(renewal.Status, afterRecord.Status);
        Timestamps.AssertEqual(renewal.UpdatedAt, afterRecord.UpdatedAt);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        var attention = Assert.Single(
            health.Attention,
            entry => entry.Kind == "renewal");
        Assert.Equal(renewal.Id.ToString(), attention.Key);
        Assert.Equal("DueSoon", attention.Status);
    }
}
