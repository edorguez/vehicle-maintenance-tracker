using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// Reads the health inputs for the signed-in account's vehicle and persists
/// component issues. Ownership always comes from the signed-in account.
/// </summary>
public interface IVehicleHealthRepository
{
    Task<HealthSource?> LoadAsync(Guid ownerId, CancellationToken cancellationToken);

    Task<ComponentIssue?> FindIssueForOwnerAsync(
        Guid ownerId,
        Guid issueId,
        CancellationToken cancellationToken);

    void Add(ComponentIssue issue);

    void Remove(ComponentIssue issue);

    Task SaveChangesAsync(CancellationToken cancellationToken);
}
