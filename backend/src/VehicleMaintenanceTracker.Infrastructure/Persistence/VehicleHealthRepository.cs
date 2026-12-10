using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Application.Health;
using VehicleMaintenanceTracker.Domain.Issues;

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

        return new HealthSource(vehicle, services, issues);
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

    public void Add(ComponentIssue issue) => context.ComponentIssues.Add(issue);

    public void Remove(ComponentIssue issue) => context.ComponentIssues.Remove(issue);

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        context.SaveChangesAsync(cancellationToken);
}
