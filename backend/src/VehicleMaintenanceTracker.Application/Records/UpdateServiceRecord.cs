using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Replaces a record's details using the same validation as create. A higher
/// mileage raises the vehicle odometer in the same save; a lower one never
/// lowers it (docs/domain.md).
/// </summary>
public sealed class UpdateServiceRecord(
    IVehicleRepository vehicles,
    IServiceRecordRepository records,
    TimeProvider timeProvider)
{
    public async Task<ServiceRecordWriteResult> ExecuteAsync(
        Guid ownerId,
        Guid recordId,
        ServiceRecordDetails details,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return ServiceRecordWriteResult.NotFound();
        }

        var record = await records.FindForVehicleAsync(vehicle.Id, recordId, cancellationToken);

        if (record is null)
        {
            return ServiceRecordWriteResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        try
        {
            record.Update(details, now, today);
        }
        catch (ServiceRecordValidationException exception)
        {
            return ServiceRecordWriteResult.Invalid(exception.Errors);
        }

        await records.UpdateAndRaiseOdometerAsync(
            record,
            vehicle.Id,
            now,
            cancellationToken);

        return ServiceRecordWriteResult.Success(record);
    }
}
