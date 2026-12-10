using System.Net;
using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

internal static class ServiceRecordTestClient
{
    public const string Path = "/api/v1/service-records";

    /// <summary>Registers a fresh account and onboards a car, as US-1/US-2 require.</summary>
    public static async Task<VehicleDto> RegisterWithVehicleAsync(HttpClient client, string prefix)
    {
        await VehicleTestClient.RegisterAsync(client, prefix);

        using var response = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        return await VehicleTestClient.ReadVehicleAsync(response);
    }

    public static GameObject Body(params (string Key, object? Value)[] overrides)
    {
        var body = new GameObject
        {
            ["performedOn"] = DateOnly.FromDateTime(DateTime.UtcNow),
            ["mileage"] = 52_300,
            ["title"] = "Tire replacement",
            ["category"] = "Repair",
            ["cost"] = 540.00m,
            ["shop"] = "Main Street Tire",
            ["notes"] = "Replaced all four",
            ["componentKeys"] = new[] { "tires" },
        };

        foreach (var (key, value) in overrides)
        {
            body[key] = value;
        }

        return body;
    }

    public static Task<HttpResponseMessage> CreateAsync(
        HttpClient client,
        IReadOnlyDictionary<string, object?> body) =>
        client.PostAsJsonAsync(Path, body, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> ListAsync(HttpClient client, string? query = null) =>
        client.GetAsync(
            query is null ? Path : $"{Path}?{query}",
            TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> GetAsync(HttpClient client, Guid id) =>
        client.GetAsync($"{Path}/{id}", TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> UpdateAsync(
        HttpClient client,
        Guid id,
        IReadOnlyDictionary<string, object?> body) =>
        client.PutAsJsonAsync($"{Path}/{id}", body, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> DeleteAsync(HttpClient client, Guid id) =>
        client.DeleteAsync($"{Path}/{id}", TestContext.Current.CancellationToken);

    public static async Task<ServiceRecordDto> CreateAndReadAsync(
        HttpClient client,
        params (string Key, object? Value)[] overrides)
    {
        using var response = await CreateAsync(client, Body(overrides));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadRecordAsync(response);
    }

    public static async Task<ServiceRecordDto> ReadRecordAsync(HttpResponseMessage response)
    {
        var record = await response.Content.ReadFromJsonAsync<ServiceRecordDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(record);
        return record;
    }

    public static async Task<ServiceRecordPageDto> ReadPageAsync(HttpResponseMessage response)
    {
        var page = await response.Content.ReadFromJsonAsync<ServiceRecordPageDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(page);
        return page;
    }
}

internal sealed record ServiceRecordDto(
    Guid Id,
    DateOnly PerformedOn,
    int Mileage,
    string Title,
    string Category,
    decimal Cost,
    string? Shop,
    string? Notes,
    IReadOnlyList<string> ComponentKeys,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

internal sealed record ServiceRecordPageDto(
    IReadOnlyList<ServiceRecordDto> Items,
    int Page,
    int PageSize,
    int Total);
