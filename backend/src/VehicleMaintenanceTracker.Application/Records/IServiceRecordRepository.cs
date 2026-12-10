using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Persistence for service records. Every query is scoped to the vehicle id
/// that the application resolved from the signed-in owner.
/// </summary>
public interface IServiceRecordRepository
{
    /// <summary>
    /// Inserts the record and raises the vehicle odometer in one transaction.
    /// The database applies GREATEST(current, record mileage), so concurrent
    /// creates can never lower the odometer.
    /// </summary>
    Task AddAndRaiseOdometerAsync(
        ServiceRecord record,
        Guid vehicleId,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<ServiceRecordPage> ListForVehicleAsync(
        Guid vehicleId,
        ServiceRecordFilter filter,
        CancellationToken cancellationToken);
}
