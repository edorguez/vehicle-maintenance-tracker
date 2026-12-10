using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Application.Stats;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// Aggregates service-record spending in PostgreSQL: one GROUP BY for the
/// all-time total and record count, one per category, and one per calendar month
/// inside the requested window. No service record is materialised.
/// </summary>
public sealed class CostStatsRepository(VehicleMaintenanceTrackerDbContext context)
    : ICostStatsRepository
{
    public async Task<CostStatsSource?> LoadAsync(
        Guid ownerId,
        DateOnly windowStart,
        DateOnly windowEndExclusive,
        CancellationToken cancellationToken)
    {
        var vehicleId = await context.Vehicles
            .AsNoTracking()
            .Where(vehicle => vehicle.OwnerId == ownerId)
            .Select(vehicle => (Guid?)vehicle.Id)
            .SingleOrDefaultAsync(cancellationToken);

        if (vehicleId is null)
        {
            return null;
        }

        var records = context.ServiceRecords
            .AsNoTracking()
            .Where(record => record.VehicleId == vehicleId);

        // Grouping by the filtered vehicle keeps the aggregate a normal GROUP BY
        // that still returns exactly one row; without the filter it would scan
        // the whole table.
        var totals = await records
            .GroupBy(record => record.VehicleId)
            .Select(group => new
            {
                Total = group.Sum(record => record.Cost),
                Count = group.Count(),
            })
            .SingleOrDefaultAsync(cancellationToken);

        var categoryTotals = await records
            .GroupBy(record => record.Category)
            .Select(group => new CategoryTotal(group.Key, group.Sum(record => record.Cost)))
            .ToListAsync(cancellationToken);

        var monthTotals = await records
            .Where(record =>
                record.PerformedOn >= windowStart && record.PerformedOn < windowEndExclusive)
            .GroupBy(record => new { record.PerformedOn.Year, record.PerformedOn.Month })
            .Select(group => new MonthAggregate(
                group.Key.Year,
                group.Key.Month,
                group.Sum(record => record.Cost)))
            .ToListAsync(cancellationToken);

        return new CostStatsSource(
            totals?.Total ?? 0m,
            totals?.Count ?? 0,
            categoryTotals,
            monthTotals);
    }
}
