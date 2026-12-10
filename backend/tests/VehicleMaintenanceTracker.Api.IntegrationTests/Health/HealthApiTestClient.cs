using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Records;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Health;

internal static class HealthApiTestClient
{
    public const string HealthPath = "/api/v1/vehicle/health";
    public const string ComponentsPath = "/api/v1/vehicle/components";
    public const string IssuesPath = "/api/v1/vehicle/issues";

    /// <summary>Registers a fresh account and onboards a car with the given mileage.</summary>
    public static async Task RegisterWithVehicleAsync(
        HttpClient client,
        string prefix,
        int currentMileage = 52_300)
    {
        await VehicleTestClient.RegisterAsync(client, prefix);

        using var response = await VehicleTestClient.CreateAsync(
            client,
            VehicleTestClient.Body(("currentMileage", currentMileage)));
        Assert.Equal(System.Net.HttpStatusCode.Created, response.StatusCode);
    }

    public static Task<HttpResponseMessage> GetHealthAsync(HttpClient client) =>
        client.GetAsync(HealthPath, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> ReportIssueAsync(
        HttpClient client,
        string componentKey,
        string? note = "Knocking noise from the front left over bumps") =>
        client.PostAsJsonAsync(
            $"{ComponentsPath}/{componentKey}/issues",
            new IssueBody(note),
            TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> DeleteIssueAsync(HttpClient client, Guid issueId) =>
        client.DeleteAsync($"{IssuesPath}/{issueId}", TestContext.Current.CancellationToken);

    /// <summary>docs/api.md: PUT /vehicle/components/{key}/interval.</summary>
    public static Task<HttpResponseMessage> SetIntervalAsync(
        HttpClient client,
        string componentKey,
        int? intervalMiles,
        int? intervalMonths) =>
        client.PutAsJsonAsync(
            $"{ComponentsPath}/{componentKey}/interval",
            new IntervalBody(intervalMiles, intervalMonths),
            TestContext.Current.CancellationToken);

    /// <summary>docs/api.md: DELETE /vehicle/components/{key}/interval.</summary>
    public static Task<HttpResponseMessage> ResetIntervalAsync(
        HttpClient client,
        string componentKey) =>
        client.DeleteAsync(
            $"{ComponentsPath}/{componentKey}/interval",
            TestContext.Current.CancellationToken);

    public static async Task<ComponentHealthDto> ReadComponentAsync(HttpResponseMessage response)
    {
        var component = await response.Content.ReadFromJsonAsync<ComponentHealthDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(component);
        return component;
    }

    public static async Task<HealthDto> ReadHealthAsync(HttpResponseMessage response)
    {
        var health = await response.Content.ReadFromJsonAsync<HealthDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(health);
        return health;
    }

    public static async Task<IssueDto> ReadIssueAsync(HttpResponseMessage response)
    {
        var issue = await response.Content.ReadFromJsonAsync<IssueDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(issue);
        return issue;
    }

    public static ComponentHealthDto Component(HealthDto health, string key) =>
        Assert.Single(health.Components, component => component.Key == key);
}

internal sealed record IssueBody(string? Note);

internal sealed record IntervalBody(int? IntervalMiles, int? IntervalMonths);

internal sealed record IssueDto(
    Guid Id,
    string ComponentKey,
    string Note,
    DateOnly ReportedOn,
    DateTimeOffset CreatedAt);

internal sealed record HealthDto(
    int CurrentMileage,
    HealthSummaryDto Summary,
    IReadOnlyList<ComponentHealthDto> Components,
    IReadOnlyList<AttentionDto> Attention);

internal sealed record HealthSummaryDto(
    int Good,
    int DueSoon,
    int Overdue,
    int NeedsRepair,
    int NoData);

internal sealed record ComponentHealthDto(
    string Key,
    string Name,
    string Group,
    string? Status,
    double? LifeRemaining,
    DateOnly? LastServicedOn,
    int? LastServicedMileage,
    DateOnly? DueOn,
    int? DueAtMileage,
    int? IntervalMiles,
    int? IntervalMonths,
    bool IsCustomInterval,
    decimal TotalSpent,
    IssueDto? OpenIssue);

internal sealed record AttentionDto(
    string Kind,
    string Key,
    string Label,
    string? Status);
