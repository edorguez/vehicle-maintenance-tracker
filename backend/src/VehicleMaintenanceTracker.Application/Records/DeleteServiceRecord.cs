using VehicleMaintenanceTracker.Application.Vehicles;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Deletes one record under the signed-in account's vehicle. Returns false for
/// a missing vehicle, an unknown record id or another user's record. Deleting
/// never lowers the vehicle odometer (docs/domain.md).
/// </summary>
public sealed class DeleteServiceRecord(
    IVehicleRepository vehicles,
    IServiceRecordRepository records)
{
    public async Task<bool> ExecuteAsync(
        Guid ownerId,
        Guid recordId,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return false;
        }

        var record = await records.FindForVehicleAsync(vehicle.Id, recordId, cancellationToken);

        if (record is null)
        {
            return false;
        }

        records.Remove(record);
        await records.SaveChangesAsync(cancellationToken);
        return true;
    }
}
