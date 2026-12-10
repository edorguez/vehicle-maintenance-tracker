using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Stats;

/// <summary>
/// Database aggregates behind <see cref="CostStats"/>. The sums are computed in
/// SQL; the use case only spreads the month aggregates across the 12 calendar
/// buckets and fills in zero months and zero categories.
/// </summary>
public sealed record CostStatsSource(
    decimal TotalAllTime,
    int RecordCount,
    IReadOnlyList<CategoryTotal> CategoryTotals,
    IReadOnlyList<MonthAggregate> MonthTotals);

/// <summary>One calendar month with records, already summed by the database.</summary>
public sealed record MonthAggregate(int Year, int Month, decimal Total);
