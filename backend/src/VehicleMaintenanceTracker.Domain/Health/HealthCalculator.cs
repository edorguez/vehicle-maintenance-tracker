using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Domain.Health;

/// <summary>
/// docs/domain.md health rules. Pure and deterministic: the caller supplies the
/// effective interval, the latest service point, the issue flag, mileage and
/// today, so the same inputs always produce the same status.
/// </summary>
public static class HealthCalculator
{
    public const double DueSoonThreshold = 0.8;
    public const double OverdueThreshold = 1.0;

    /// <param name="interval">
    /// Effective interval, or null for an untracked component.
    /// </param>
    public static ComponentHealth Evaluate(
        ServiceInterval? interval,
        ServicePoint? last,
        bool hasOpenIssue,
        int currentMileage,
        DateOnly today)
    {
        // Untracked components are selectable but never get a health estimate.
        if (interval is null)
        {
            return new ComponentHealth(Status: null, LifeRemaining: null);
        }

        if (hasOpenIssue)
        {
            return new ComponentHealth(HealthStatus.NeedsRepair, LifeRemaining: 0);
        }

        if (last is null)
        {
            return new ComponentHealth(HealthStatus.NoData, LifeRemaining: null);
        }

        var used = Math.Max(
            interval.MileageFraction(last, currentMileage),
            interval.TimeFraction(last, today));

        var status = used switch
        {
            >= OverdueThreshold => HealthStatus.Overdue,
            >= DueSoonThreshold => HealthStatus.DueSoon,
            _ => HealthStatus.Good,
        };

        return new ComponentHealth(status, Math.Clamp(1 - used, 0, 1));
    }
}
