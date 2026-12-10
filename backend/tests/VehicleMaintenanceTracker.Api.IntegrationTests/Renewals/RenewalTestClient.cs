using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Renewals;

internal static class RenewalTestClient
{
    public const string Path = "/api/v1/renewals";

    /// <summary>Registers a fresh account and onboards a car.</summary>
    public static async Task RegisterWithVehicleAsync(HttpClient client, string prefix)
    {
        await VehicleTestClient.RegisterAsync(client, prefix);

        using var response = await VehicleTestClient.CreateAsync(client, VehicleTestClient.Body());
        Assert.Equal(System.Net.HttpStatusCode.Created, response.StatusCode);
    }

    public static GameObject Body(params (string Key, object? Value)[] overrides)
    {
        var body = new GameObject
        {
            ["type"] = "Insurance",
            ["provider"] = "Example Mutual",
            ["expiresOn"] = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(21),
            ["cost"] = 720.00m,
            ["notes"] = "Policy 123",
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

    public static Task<HttpResponseMessage> ListAsync(HttpClient client) =>
        client.GetAsync(Path, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> UpdateAsync(
        HttpClient client,
        Guid id,
        IReadOnlyDictionary<string, object?> body) =>
        client.PutAsJsonAsync($"{Path}/{id}", body, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> DeleteAsync(HttpClient client, Guid id) =>
        client.DeleteAsync($"{Path}/{id}", TestContext.Current.CancellationToken);

    public static async Task<RenewalDto> CreateAndReadAsync(
        HttpClient client,
        params (string Key, object? Value)[] overrides)
    {
        using var response = await CreateAsync(client, Body(overrides));
        Assert.Equal(System.Net.HttpStatusCode.Created, response.StatusCode);
        return await ReadRenewalAsync(response);
    }

    public static async Task<RenewalDto> ReadRenewalAsync(HttpResponseMessage response)
    {
        var renewal = await response.Content.ReadFromJsonAsync<RenewalDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(renewal);
        return renewal;
    }

    public static async Task<RenewalListDto> ReadListAsync(HttpResponseMessage response)
    {
        var list = await response.Content.ReadFromJsonAsync<RenewalListDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(list);
        return list;
    }

    public static async Task<IReadOnlyList<RenewalDto>> ListRenewalsAsync(HttpClient client)
    {
        using var response = await ListAsync(client);
        Assert.Equal(System.Net.HttpStatusCode.OK, response.StatusCode);
        return (await ReadListAsync(response)).Items;
    }
}

internal sealed record RenewalDto(
    Guid Id,
    string Type,
    string? Provider,
    DateOnly ExpiresOn,
    decimal? Cost,
    string? Notes,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

internal sealed record RenewalListDto(IReadOnlyList<RenewalDto> Items);
