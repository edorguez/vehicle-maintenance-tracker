using VehicleMaintenanceTracker.Application.Vehicles;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>Lists the signed-in account's records; no vehicle means 404.</summary>
public sealed class ListServiceRecords(
    IVehicleRepository vehicles,
    IServiceRecordRepository records)
{
    public async Task<ServiceRecordPage?> ExecuteAsync(
        Guid ownerId,
        ServiceRecordFilter filter,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        return vehicle is null
            ? null
            : await records.ListForVehicleAsync(vehicle.Id, filter, cancellationToken);
    }
}
