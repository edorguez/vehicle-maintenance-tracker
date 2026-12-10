using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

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

        // docs/domain.md: a manual correction may lower the odometer, but never
        // below the highest logged record. Out-of-range values keep the domain's
        // own message instead of a floor message they cannot satisfy.
        if (mileage is >= 0 and <= Vehicle.MaxMileage)
        {
            var highestRecordMileage = await records.HighestMileageForVehicleAsync(
                vehicle.Id,
                cancellationToken);

            if (highestRecordMileage is int floor && mileage < floor)
            {
                return VehicleWriteResult.Invalid(
                    new Dictionary<string, string[]>
                    {
                        ["mileage"] =
                        [
                            $"Mileage cannot be lower than the highest service record ({floor} mi).",
                        ],
                    });
            }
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
