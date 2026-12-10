using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

/// <summary>
/// Replaces the odometer reading by hand. docs/domain.md allows lowering it,
/// but not below the highest mileage already on a service record, so the floor
/// is read from the records before the vehicle validates the new value.
/// </summary>
public sealed class UpdateOdometer(
    IVehicleRepository vehicles,
    IServiceRecordRepository records,
    TimeProvider timeProvider)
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

        var highestRecordMileage = await records.HighestMileageForVehicleAsync(
            vehicle.Id,
            cancellationToken);

        try
        {
            vehicle.UpdateMileage(mileage, highestRecordMileage, timeProvider.GetUtcNow());
        }
        catch (VehicleValidationException exception)
        {
            return VehicleWriteResult.Invalid(exception.Errors);
        }

        await vehicles.SaveChangesAsync(cancellationToken);

        return VehicleWriteResult.Success(vehicle);
    }
}
