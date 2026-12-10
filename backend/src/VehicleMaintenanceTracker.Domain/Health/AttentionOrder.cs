namespace VehicleMaintenanceTracker.Domain.Health;

/// <summary>
/// docs/domain.md: Needs attention holds NeedsRepair first, then Overdue, then
/// DueSoon. Good, NoData and untracked entries never appear.
/// </summary>
public static class AttentionOrder
{
    public static bool IsAttention(HealthStatus? status) =>
        status is HealthStatus.NeedsRepair or HealthStatus.Overdue or HealthStatus.DueSoon;

    /// <summary>Lower ranks are more urgent; the order is stable across the app.</summary>
    public static int Rank(HealthStatus status) => status switch
    {
        HealthStatus.NeedsRepair => 0,
        HealthStatus.Overdue => 1,
        HealthStatus.DueSoon => 2,
        _ => 3,
    };
}
