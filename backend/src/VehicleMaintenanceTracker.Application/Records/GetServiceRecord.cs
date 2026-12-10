using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Reads one record under the signed-in account's vehicle. No vehicle and an
/// unknown or foreign record both produce null, which the endpoint maps to 404.
/// </summary>
public sealed class GetServiceRecord(
    IVehicleRepository vehicles,
    IServiceRecordRepository records)
{
    public async Task<ServiceRecord?> ExecuteAsync(
        Guid ownerId,
        Guid recordId,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        return vehicle is null
            ? null
            : await records.FindForVehicleAsync(vehicle.Id, recordId, cancellationToken);
    }
}
