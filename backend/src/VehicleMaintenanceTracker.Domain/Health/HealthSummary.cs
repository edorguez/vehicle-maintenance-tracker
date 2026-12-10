namespace VehicleMaintenanceTracker.Domain.Health;

/// <summary>
/// docs/domain.md: summary counts cover tracked components only and the five
/// counts always sum to 13. Untracked components have a null status and are
/// never counted.
/// </summary>
public sealed record HealthSummary(
    int Good,
    int DueSoon,
    int Overdue,
    int NeedsRepair,
    int NoData)
{
    public static HealthSummary Count(IEnumerable<ComponentHealth> trackedComponents)
    {
        var counts = trackedComponents
            .Where(component => component.Status is not null)
            .GroupBy(component => component.Status!.Value)
            .ToDictionary(group => group.Key, group => group.Count());

        return new HealthSummary(
            counts.GetValueOrDefault(HealthStatus.Good),
            counts.GetValueOrDefault(HealthStatus.DueSoon),
            counts.GetValueOrDefault(HealthStatus.Overdue),
            counts.GetValueOrDefault(HealthStatus.NeedsRepair),
            counts.GetValueOrDefault(HealthStatus.NoData));
    }
}
