using System.Net;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Health;

[Collection(AuthTestCollection.Name)]
public sealed class IssueApiTests(AuthDatabaseFixture database)
{
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task ReportIssue_WithATrackedComponent_Returns201AndNeedsRepair()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-report");

        using var response = await HealthApiTestClient.ReportIssueAsync(
            client,
            "suspension",
            "Knocking noise from the front left over bumps");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var issue = await HealthApiTestClient.ReadIssueAsync(response);
        Assert.Equal("suspension", issue.ComponentKey);
        Assert.Equal("Knocking noise from the front left over bumps", issue.Note);
        Assert.Equal(Today, issue.ReportedOn);
        Assert.NotEqual(Guid.Empty, issue.Id);
        Assert.NotNull(response.Headers.Location);
        Assert.EndsWith($"/api/v1/vehicle/issues/{issue.Id}", response.Headers.Location.ToString(), StringComparison.Ordinal);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        var suspension = HealthApiTestClient.Component(health, "suspension");

        Assert.Equal("NeedsRepair", suspension.Status);
        Assert.Equal(0, suspension.LifeRemaining);
        Assert.NotNull(suspension.OpenIssue);
        Assert.Equal(issue.Id, suspension.OpenIssue.Id);
        Assert.Equal(1, health.Summary.NeedsRepair);
        Assert.Equal(new AttentionDto("component", "suspension", "Suspension", "NeedsRepair"), health.Attention[0]);
    }

    [Fact]
    public async Task ReportIssue_WithAnUnknownComponent_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-unknown-key");

        using var response = await HealthApiTestClient.ReportIssueAsync(client, "flux-capacitor");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains("flux-capacitor", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
    }

    [Fact]
    public async Task ReportIssue_ForAnUntrackedComponent_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-untracked");

        using var response = await HealthApiTestClient.ReportIssueAsync(client, "seats", "Torn driver seat");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Contains("tracked", await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task ReportIssue_WithAnEmptyNote_Returns400()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-empty-note");

        using var response = await HealthApiTestClient.ReportIssueAsync(client, "suspension", "   ");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task ReportIssue_WithAnOpenIssueForTheComponent_Returns409()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-duplicate");

        using var first = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        using var second = await HealthApiTestClient.ReportIssueAsync(client, "suspension", "Second report");

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("application/problem+json", second.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task ReportIssue_ConcurrentRequests_AllowOnlyOneOpenIssue()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-concurrent");

        var responses = await Task.WhenAll(
            HealthApiTestClient.ReportIssueAsync(client, "suspension"),
            HealthApiTestClient.ReportIssueAsync(client, "suspension"));

        try
        {
            Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Created);
            Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Conflict);

            using var third = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
            Assert.Equal(HttpStatusCode.Conflict, third.StatusCode);
        }
        finally
        {
            foreach (var response in responses)
            {
                response.Dispose();
            }
        }

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(health, "suspension").Status);
    }

    [Fact]
    public async Task ReportIssue_WithoutAVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "issue-no-vehicle");

        using var response = await HealthApiTestClient.ReportIssueAsync(client, "suspension");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task ReportIssue_WithoutCsrfHeader_Returns403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-report-csrf");
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var response = await HealthApiTestClient.ReportIssueAsync(client, "suspension");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task IssueEndpoints_WhenSignedOut_Return401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var health = await HealthApiTestClient.GetHealthAsync(client);
        Assert.Equal(HttpStatusCode.Unauthorized, health.StatusCode);
        Assert.False((int)health.StatusCode is >= 300 and < 400);

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Unauthorized, report.StatusCode);
        Assert.False((int)report.StatusCode is >= 300 and < 400);

        using var delete = await HealthApiTestClient.DeleteIssueAsync(client, Guid.CreateVersion7());
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
        Assert.False((int)delete.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task DeleteIssue_RemovesItAndRestoresTheCalculatedStatus()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-delete");

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        var issue = await HealthApiTestClient.ReadIssueAsync(report);

        using var delete = await HealthApiTestClient.DeleteIssueAsync(client, issue.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        Assert.Equal("NoData", HealthApiTestClient.Component(health, "suspension").Status);

        using var again = await HealthApiTestClient.ReportIssueAsync(client, "suspension", "Reported again");
        Assert.Equal(HttpStatusCode.Created, again.StatusCode);

        using var deleteAgain = await HealthApiTestClient.DeleteIssueAsync(client, issue.Id);
        Assert.Equal(HttpStatusCode.NotFound, deleteAgain.StatusCode);
    }

    [Fact]
    public async Task DeleteIssue_ForAnotherUsersIssue_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(ownerClient, "issue-owner");
        await HealthApiTestClient.RegisterWithVehicleAsync(otherClient, "issue-other");

        using var report = await HealthApiTestClient.ReportIssueAsync(ownerClient, "suspension");
        var issue = await HealthApiTestClient.ReadIssueAsync(report);

        using var delete = await HealthApiTestClient.DeleteIssueAsync(otherClient, issue.Id);

        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(ownerClient);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);
        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(health, "suspension").Status);
    }

    [Fact]
    public async Task DeleteIssue_WithoutCsrfHeader_Returns403()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-delete-csrf");

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        var issue = await HealthApiTestClient.ReadIssueAsync(report);
        client.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);

        using var delete = await HealthApiTestClient.DeleteIssueAsync(client, issue.Id);

        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);
        Assert.Equal("application/problem+json", delete.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Issue_IsResolvedByALaterRecordAndReopensWhenThatRecordIsDeleted()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-resolve");

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Created, report.StatusCode);

        var record = await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 52_300),
            ("componentKeys", new[] { "suspension" }));

        using var resolvedResponse = await HealthApiTestClient.GetHealthAsync(client);
        var resolved = await HealthApiTestClient.ReadHealthAsync(resolvedResponse);
        Assert.NotEqual("NeedsRepair", HealthApiTestClient.Component(resolved, "suspension").Status);
        Assert.Null(HealthApiTestClient.Component(resolved, "suspension").OpenIssue);

        using var secondReport = await HealthApiTestClient.ReportIssueAsync(client, "suspension", "A new problem");
        Assert.Equal(HttpStatusCode.Created, secondReport.StatusCode);

        using var delete = await ServiceRecordTestClient.DeleteAsync(client, record.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        using var reopenedResponse = await HealthApiTestClient.GetHealthAsync(client);
        var reopened = await HealthApiTestClient.ReadHealthAsync(reopenedResponse);
        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(reopened, "suspension").Status);
    }

    [Fact]
    public async Task Issue_IsNotResolvedByARecordPerformedBeforeTheReportedDay()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-before-day");

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Created, report.StatusCode);

        await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today.AddDays(-1)),
            ("mileage", 52_300),
            ("componentKeys", new[] { "suspension" }));

        using var healthResponse = await HealthApiTestClient.GetHealthAsync(client);
        var health = await HealthApiTestClient.ReadHealthAsync(healthResponse);

        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(health, "suspension").Status);
    }

    [Fact]
    public async Task Issue_ReopensWhenTheResolvingRecordNoLongerCoversTheComponent()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await HealthApiTestClient.RegisterWithVehicleAsync(client, "issue-edit");

        using var report = await HealthApiTestClient.ReportIssueAsync(client, "suspension");
        Assert.Equal(HttpStatusCode.Created, report.StatusCode);

        var record = await ServiceRecordTestClient.CreateAndReadAsync(
            client,
            ("performedOn", Today),
            ("mileage", 52_300),
            ("componentKeys", new[] { "suspension" }));

        using var resolvedResponse = await HealthApiTestClient.GetHealthAsync(client);
        var resolved = await HealthApiTestClient.ReadHealthAsync(resolvedResponse);
        Assert.NotEqual("NeedsRepair", HealthApiTestClient.Component(resolved, "suspension").Status);

        using var update = await ServiceRecordTestClient.UpdateAsync(
            client,
            record.Id,
            ServiceRecordTestClient.Body(
                ("performedOn", Today),
                ("mileage", 52_300),
                ("componentKeys", Array.Empty<string>())));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        using var reopenedResponse = await HealthApiTestClient.GetHealthAsync(client);
        var reopened = await HealthApiTestClient.ReadHealthAsync(reopenedResponse);

        Assert.Equal("NeedsRepair", HealthApiTestClient.Component(reopened, "suspension").Status);
    }
}
