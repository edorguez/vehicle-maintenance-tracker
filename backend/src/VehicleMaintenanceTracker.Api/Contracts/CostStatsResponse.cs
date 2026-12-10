namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>GET /stats/costs: service-record spending totals.</summary>
/// <param name="TotalAllTime">Sum of every service-record cost.</param>
/// <param name="TotalLast12Months">Sum of <paramref name="ByMonth"/>.</param>
/// <param name="RecordCount">How many service records the account has.</param>
/// <param name="ByCategory">All six categories, zeros included.</param>
/// <param name="ByMonth">Exactly 12 chronological calendar months, zeros included.</param>
public sealed record CostStatsResponse(
    decimal TotalAllTime,
    decimal TotalLast12Months,
    int RecordCount,
    IReadOnlyList<CategoryTotalResponse> ByCategory,
    IReadOnlyList<MonthTotalResponse> ByMonth);

/// <summary>One record category's all-time total.</summary>
public sealed record CategoryTotalResponse(string Category, decimal Total);

/// <summary>One calendar month's total, keyed as "YYYY-MM".</summary>
public sealed record MonthTotalResponse(string Month, decimal Total);
