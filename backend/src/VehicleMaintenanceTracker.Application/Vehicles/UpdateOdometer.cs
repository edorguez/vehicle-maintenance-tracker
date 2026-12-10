using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

public sealed class UpdateOdometer(IVehicleRepository vehicles, TimeProvider timeProvider)
{
    public async Task<VehicleWriteResult> ExecuteAsync(
        Guid ownerId,
        int mileage,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return VehicleWriteResult.NotFound();
        }

        try
        {
            vehicle.UpdateMileage(mileage, timeProvider.GetUtcNow());
        }
        catch (VehicleValidationException exception)
        {
            return VehicleWriteResult.Invalid(exception.Errors);
        }

        await vehicles.SaveChangesAsync(cancellationToken);

        return VehicleWriteResult.Success(vehicle);
    }
}
