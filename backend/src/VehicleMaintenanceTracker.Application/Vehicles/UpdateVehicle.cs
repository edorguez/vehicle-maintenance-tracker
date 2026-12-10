using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

public sealed class UpdateVehicle(IVehicleRepository vehicles, TimeProvider timeProvider)
{
    public async Task<VehicleWriteResult> ExecuteAsync(
        Guid ownerId,
        VehicleDetails details,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return VehicleWriteResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        try
        {
            vehicle.UpdateDetails(details, now, DateOnly.FromDateTime(now.UtcDateTime));
        }
        catch (VehicleValidationException exception)
        {
            return VehicleWriteResult.Invalid(exception.Errors);
        }

        await vehicles.SaveChangesAsync(cancellationToken);

        return VehicleWriteResult.Success(vehicle);
    }
}
