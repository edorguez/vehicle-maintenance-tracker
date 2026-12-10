using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>
/// Persistence for renewals. Every query is scoped to the vehicle id that the
/// application resolved from the signed-in owner.
/// </summary>
public interface IRenewalRepository
{
    /// <summary>docs/api.md: all renewals for the vehicle, soonest expiry first.</summary>
    Task<IReadOnlyList<Renewal>> ListForVehicleAsync(
        Guid vehicleId,
        CancellationToken cancellationToken);

    /// <summary>
    /// Loads one renewal scoped to the vehicle, so another user's id is
    /// indistinguishable from a missing one.
    /// </summary>
    Task<Renewal?> FindForVehicleAsync(
        Guid vehicleId,
        Guid renewalId,
        CancellationToken cancellationToken);

    void Add(Renewal renewal);

    void Remove(Renewal renewal);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
