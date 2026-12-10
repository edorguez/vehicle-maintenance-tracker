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

    /// <summary>
    /// Loads one record scoped to the vehicle the application resolved from the
    /// signed-in owner, so another user's id is indistinguishable from a missing
    /// one. Components are included for the response and for an update diff.
    /// </summary>
    Task<ServiceRecord?> FindForVehicleAsync(
        Guid vehicleId,
        Guid recordId,
        CancellationToken cancellationToken);

    /// <summary>
    /// Saves the changed record and raises the vehicle odometer in one
    /// transaction. The database applies GREATEST(current, record mileage), so
    /// an update can raise the odometer but never lower it.
    /// </summary>
    Task UpdateAndRaiseOdometerAsync(
        ServiceRecord record,
        Guid vehicleId,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task DeleteAsync(ServiceRecord record, CancellationToken cancellationToken);

    /// <summary>
    /// The highest mileage any record has, or null when the vehicle has no
    /// records. docs/domain.md: a manual odometer correction may not go below it.
    /// </summary>
    Task<int?> HighestMileageForVehicleAsync(
        Guid vehicleId,
        CancellationToken cancellationToken);
}
