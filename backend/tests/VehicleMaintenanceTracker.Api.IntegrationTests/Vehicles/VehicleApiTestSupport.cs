using System.Net;
using System.Net.Http.Json;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

internal static class VehicleTestClient
{
    public const string Path = "/api/v1/vehicle";

    public static async Task<Guid> RegisterAsync(HttpClient client, string prefix)
    {
        var email = $"{prefix}-{Guid.NewGuid():N}@example.com";
        using var response = await AuthTestClient.RegisterAsync(client, email);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await AuthTestClient.ReadUserAsync(response)).Id;
    }

    public static GameObject Body(params (string Key, object? Value)[] overrides)
    {
        var body = new GameObject
        {
            ["make"] = "Toyota",
            ["model"] = "Corolla",
            ["year"] = 2019,
            ["currentMileage"] = 52_300,
            ["nickname"] = "Daily",
            ["plate"] = "ABC1234",
            ["vin"] = "1ABCDE4EF5GH67890",
            ["notes"] = "Commute car",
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

    public static Task<HttpResponseMessage> GetAsync(HttpClient client) =>
        client.GetAsync(Path, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> UpdateAsync(
        HttpClient client,
        IReadOnlyDictionary<string, object?> body) =>
        client.PutAsJsonAsync(Path, body, TestContext.Current.CancellationToken);

    public static Task<HttpResponseMessage> UpdateOdometerAsync(
        HttpClient client,
        IReadOnlyDictionary<string, object?> body) =>
        client.PutAsJsonAsync(
            $"{Path}/odometer", body, TestContext.Current.CancellationToken);

    public static async Task<VehicleDto> ReadVehicleAsync(HttpResponseMessage response)
    {
        var vehicle = await response.Content.ReadFromJsonAsync<VehicleDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(vehicle);
        return vehicle;
    }
}

internal sealed class GameObject : Dictionary<string, object?>
{
    public GameObject()
        : base(StringComparer.Ordinal)
    {
    }
}

internal sealed record VehicleDto(
    Guid Id,
    string Make,
    string Model,
    int Year,
    int CurrentMileage,
    string? Nickname,
    string? Plate,
    string? Vin,
    string? Notes,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
