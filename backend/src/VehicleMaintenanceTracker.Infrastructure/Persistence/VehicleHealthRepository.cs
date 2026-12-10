using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using VehicleMaintenanceTracker.Application.Health;
using VehicleMaintenanceTracker.Domain.Issues;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// Loads the health inputs with one query per source (vehicle, service entries,
/// issues) so GET /vehicle/health stays constant regardless of catalog size.
/// </summary>
public sealed class VehicleHealthRepository(VehicleMaintenanceTrackerDbContext context)
    : IVehicleHealthRepository
{
    public async Task<HealthSource?> LoadAsync(Guid ownerId, CancellationToken cancellationToken)
    {
        var vehicle = await context.Vehicles
            .AsNoTracking()
            .SingleOrDefaultAsync(candidate => candidate.OwnerId == ownerId, cancellationToken);

        if (vehicle is null)
        {
            return null;
        }

        var services = await context.ServiceRecords
            .AsNoTracking()
            .Where(record => record.VehicleId == vehicle.Id)
            .SelectMany(
                record => record.Components,
                (record, component) => new ComponentServiceEntry(
                    record.Id,
                    component.ComponentKey,
                    record.PerformedOn,
                    record.Mileage,
                    record.CreatedAt,
                    record.Cost))
            .ToListAsync(cancellationToken);

        var issues = await context.ComponentIssues
            .AsNoTracking()
            .Where(issue => issue.VehicleId == vehicle.Id)
            .ToListAsync(cancellationToken);

        var intervalOverrides = await context.IntervalOverrides
            .AsNoTracking()
            .Where(interval => interval.VehicleId == vehicle.Id)
            .ToListAsync(cancellationToken);

        // Renewals feed the Needs attention list, not the component statuses.
        var renewals = await context.Renewals
            .AsNoTracking()
            .Where(renewal => renewal.VehicleId == vehicle.Id)
            .ToListAsync(cancellationToken);

        return new HealthSource(vehicle, services, issues, intervalOverrides, renewals);
    }

    public Task<ComponentIssue?> FindIssueForOwnerAsync(
        Guid ownerId,
        Guid issueId,
        CancellationToken cancellationToken) =>
        (from issue in context.ComponentIssues
         join vehicle in context.Vehicles on issue.VehicleId equals vehicle.Id
         where issue.Id == issueId && vehicle.OwnerId == ownerId
         select issue)
        .SingleOrDefaultAsync(cancellationToken);

    public Task<IntervalOverride?> FindIntervalOverrideAsync(
        Guid vehicleId,
        string componentKey,
        CancellationToken cancellationToken) =>
        (from interval in context.IntervalOverrides
         where interval.VehicleId == vehicleId && interval.ComponentKey == componentKey
         select interval)
        .SingleOrDefaultAsync(cancellationToken);

    public async Task<IIssueReportLock> LockIssueReportingAsync(
        Guid vehicleId,
        string componentKey,
        CancellationToken cancellationToken)
    {
        var transaction = await context.Database.BeginTransactionAsync(cancellationToken);

        try
        {
            // A transaction-scoped advisory lock serializes the derived open-issue
            // check with the insert for this vehicle and component. Postgres releases
            // it automatically when the transaction commits or rolls back.
            var key = $"{vehicleId:N}:{componentKey}";
            await context.Database.ExecuteSqlAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))",
                cancellationToken);

            return new IssueReportLock(transaction);
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    public void Add(ComponentIssue issue) => context.ComponentIssues.Add(issue);

    public void Remove(ComponentIssue issue) => context.ComponentIssues.Remove(issue);

    public void Add(IntervalOverride interval) => context.IntervalOverrides.Add(interval);

    public void Remove(IntervalOverride interval) => context.IntervalOverrides.Remove(interval);

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        context.SaveChangesAsync(cancellationToken);

    private sealed class IssueReportLock(IDbContextTransaction transaction) : IIssueReportLock
    {
        public Task CommitAsync(CancellationToken cancellationToken) =>
            transaction.CommitAsync(cancellationToken);

        public ValueTask DisposeAsync() => transaction.DisposeAsync();
    }
}
