using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

/// <summary>Persistence for the vehicle aggregate, keyed by the signed-in owner.</summary>
public interface IVehicleRepository
{
    Task<Vehicle?> FindForOwnerAsync(Guid ownerId, CancellationToken cancellationToken);

    Task<bool> ExistsForOwnerAsync(Guid ownerId, CancellationToken cancellationToken);

    /// <summary>
    /// Adds the vehicle and saves. Returns false when the unique owner index
    /// rejects a second vehicle, including when two creates race.
    /// </summary>
    Task<bool> TryAddAsync(Vehicle vehicle, CancellationToken cancellationToken);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
