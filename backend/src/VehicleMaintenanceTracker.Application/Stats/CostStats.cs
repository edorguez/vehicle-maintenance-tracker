using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Stats;

/// <summary>
/// docs/api.md: service-record spending totals. Renewal costs are excluded; only
/// service records contribute.
/// </summary>
public sealed record CostStats(
    decimal TotalAllTime,
    decimal TotalLast12Months,
    int RecordCount,
    IReadOnlyList<CategoryTotal> ByCategory,
    IReadOnlyList<MonthTotal> ByMonth);

/// <summary>One category's all-time total. Every category is returned, including zeros.</summary>
public sealed record CategoryTotal(RecordCategory Category, decimal Total);

/// <summary>One calendar month's total. <paramref name="Month"/> is the first day of that month.</summary>
public sealed record MonthTotal(DateOnly Month, decimal Total);
