using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Application.Renewals;
using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class RenewalRepository(VehicleMaintenanceTrackerDbContext context)
    : IRenewalRepository
{
    /// <summary>docs/api.md: soonest expiry first, then id for a stable order.</summary>
    public async Task<IReadOnlyList<Renewal>> ListForVehicleAsync(
        Guid vehicleId,
        CancellationToken cancellationToken) =>
        await context.Renewals
            .AsNoTracking()
            .Where(renewal => renewal.VehicleId == vehicleId)
            .OrderBy(renewal => renewal.ExpiresOn)
            .ThenBy(renewal => renewal.Id)
            .ToListAsync(cancellationToken);

    public Task<Renewal?> FindForVehicleAsync(
        Guid vehicleId,
        Guid renewalId,
        CancellationToken cancellationToken) =>
        context.Renewals.SingleOrDefaultAsync(
            renewal => renewal.Id == renewalId && renewal.VehicleId == vehicleId,
            cancellationToken);

    public void Add(Renewal renewal) => context.Renewals.Add(renewal);

    public void Remove(Renewal renewal) => context.Renewals.Remove(renewal);

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        context.SaveChangesAsync(cancellationToken);
}
