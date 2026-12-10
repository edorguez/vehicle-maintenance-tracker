namespace VehicleMaintenanceTracker.Domain.Health;

/// <summary>
/// docs/domain.md: a tracked component is Good, DueSoon, Overdue, NeedsRepair
/// or NoData. Untracked components have no status (<c>null</c>).
/// </summary>
public enum HealthStatus
{
    Good,
    DueSoon,
    Overdue,
    NeedsRepair,
    NoData,
}
