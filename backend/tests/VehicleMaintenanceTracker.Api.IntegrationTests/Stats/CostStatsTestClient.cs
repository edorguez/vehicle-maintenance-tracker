using System.Net.Http.Json;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Stats;

internal static class CostStatsTestClient
{
    public const string Path = "/api/v1/stats/costs";

    public static Task<HttpResponseMessage> GetAsync(HttpClient client) =>
        client.GetAsync(Path, TestContext.Current.CancellationToken);

    public static async Task<CostStatsDto> ReadAsync(HttpResponseMessage response)
    {
        var stats = await response.Content.ReadFromJsonAsync<CostStatsDto>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(stats);
        return stats;
    }
}

internal sealed record CostStatsDto(
    decimal TotalAllTime,
    decimal TotalLast12Months,
    int RecordCount,
    IReadOnlyList<CategoryTotalDto> ByCategory,
    IReadOnlyList<MonthTotalDto> ByMonth);

internal sealed record CategoryTotalDto(string Category, decimal Total);

internal sealed record MonthTotalDto(string Month, decimal Total);
