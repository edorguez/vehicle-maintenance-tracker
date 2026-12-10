using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

public sealed class GetVehicle(IVehicleRepository vehicles)
{
    public Task<Vehicle?> ExecuteAsync(Guid ownerId, CancellationToken cancellationToken) =>
        vehicles.FindForOwnerAsync(ownerId, cancellationToken);
}
