namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>
/// docs/domain.md: a renewal is Good, DueSoon or Overdue. It is calculated on
/// read from the expiry date, so a stored row never carries a stale verdict.
/// </summary>
public enum RenewalStatus
{
    Good,
    DueSoon,
    Overdue,
}
