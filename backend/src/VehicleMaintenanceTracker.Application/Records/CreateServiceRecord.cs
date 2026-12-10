using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Creates a record under the signed-in account's vehicle and raises the
/// odometer when the record mileage is higher (docs/domain.md).
/// </summary>
public sealed class CreateServiceRecord(
    IVehicleRepository vehicles,
    IServiceRecordRepository records,
    TimeProvider timeProvider)
{
    public async Task<ServiceRecordWriteResult> ExecuteAsync(
        Guid ownerId,
        ServiceRecordDetails details,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return ServiceRecordWriteResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        ServiceRecord record;
        try
        {
            record = ServiceRecord.Create(
                Guid.CreateVersion7(),
                vehicle.Id,
                details,
                now,
                today);
        }
        catch (ServiceRecordValidationException exception)
        {
            return ServiceRecordWriteResult.Invalid(exception.Errors);
        }

        vehicle.RaiseOdometer(record.Mileage, now);
        records.Add(record);
        await records.SaveChangesAsync(cancellationToken);

        return ServiceRecordWriteResult.Success(record);
    }
}
