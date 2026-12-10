using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// Persistence for service records. Every query is scoped to the vehicle id
/// that the application resolved from the signed-in owner.
/// </summary>
public interface IServiceRecordRepository
{
    void Add(ServiceRecord record);

    /// <summary>
    /// Saves the new record together with any odometer change on the tracked
    /// vehicle, so the two rows commit or roll back as one.
    /// </summary>
    Task SaveChangesAsync(CancellationToken cancellationToken);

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

    void Remove(ServiceRecord record);
}
