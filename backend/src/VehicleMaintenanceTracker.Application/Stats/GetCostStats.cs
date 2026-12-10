using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Stats;

/// <summary>
/// docs/api.md: all-time and last-12-calendar-month service-record spending, by
/// category and by month. The window is the current UTC calendar month plus the
/// previous 11 months, not a rolling 365-day window; it always has exactly 12
/// chronological buckets, zero months included.
/// </summary>
public sealed class GetCostStats(ICostStatsRepository repository, TimeProvider timeProvider)
{
    public const int MonthsInWindow = 12;

    public async Task<CostStats?> ExecuteAsync(Guid ownerId, CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var currentMonth = new DateOnly(today.Year, today.Month, 1);
        var windowStart = currentMonth.AddMonths(1 - MonthsInWindow);
        var windowEndExclusive = currentMonth.AddMonths(1);

        var source = await repository.LoadAsync(
            ownerId,
            windowStart,
            windowEndExclusive,
            cancellationToken);

        if (source is null)
        {
            return null;
        }

        var totalsByCategory = source.CategoryTotals
            .ToDictionary(total => total.Category, total => total.Total);
        var byCategory = Enum.GetValues<RecordCategory>()
            .Select(category => new CategoryTotal(
                category,
                totalsByCategory.GetValueOrDefault(category)))
            .ToArray();

        var totalsByMonth = source.MonthTotals
            .ToDictionary(total => (total.Year, total.Month), total => total.Total);
        var byMonth = new MonthTotal[MonthsInWindow];

        for (var index = 0; index < MonthsInWindow; index++)
        {
            var month = windowStart.AddMonths(index);
            byMonth[index] = new MonthTotal(
                month,
                totalsByMonth.GetValueOrDefault((month.Year, month.Month)));
        }

        return new CostStats(
            source.TotalAllTime,
            byMonth.Sum(month => month.Total),
            source.RecordCount,
            byCategory,
            byMonth);
    }
}
