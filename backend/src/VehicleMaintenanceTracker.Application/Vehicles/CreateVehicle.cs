using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

public sealed class CreateVehicle(IVehicleRepository vehicles, TimeProvider timeProvider)
{
    public async Task<VehicleWriteResult> ExecuteAsync(
        Guid ownerId,
        VehicleDetails details,
        int currentMileage,
        CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        Vehicle vehicle;
        try
        {
            vehicle = Vehicle.Create(
                Guid.CreateVersion7(),
                ownerId,
                details,
                currentMileage,
                now,
                today);
        }
        catch (VehicleValidationException exception)
        {
            return VehicleWriteResult.Invalid(exception.Errors);
        }

        return await vehicles.TryAddAsync(vehicle, cancellationToken)
            ? VehicleWriteResult.Success(vehicle)
            : VehicleWriteResult.Conflict();
    }
}
