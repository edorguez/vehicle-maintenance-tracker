using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Health;
using VehicleMaintenanceTracker.Domain.Renewals;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// Calculates the docs/domain.md health rules on read, using each component's
/// effective interval: the override when one exists, otherwise the catalog
/// default.
/// </summary>
public sealed class GetVehicleHealth(
    IVehicleHealthRepository repository,
    TimeProvider timeProvider)
{
    public async Task<VehicleHealth?> ExecuteAsync(Guid ownerId, CancellationToken cancellationToken)
    {
        var source = await repository.LoadAsync(ownerId, cancellationToken);

        if (source is null)
        {
            return null;
        }

        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var servicesByKey = source.Services.ToLookup(service => service.ComponentKey, StringComparer.Ordinal);
        var issuesByKey = source.Issues.ToLookup(issue => issue.ComponentKey, StringComparer.Ordinal);
        var overridesByKey = source.IntervalOverrides.ToLookup(
            intervalOverride => intervalOverride.ComponentKey,
            StringComparer.Ordinal);
        var reports = new List<ComponentHealthReport>(ComponentCatalog.All.Count);

        foreach (var component in ComponentCatalog.All)
        {
            var services = servicesByKey[component.Key].ToArray();
            var latest = LatestService(services);
            var intervalOverride = overridesByKey[component.Key].FirstOrDefault();
            var interval = component.Group == ComponentGroup.Untracked
                ? null
                : EffectiveInterval(component, intervalOverride);
            var last = latest is null
                ? null
                : new ServicePoint(latest.PerformedOn, latest.Mileage);
            var openIssue = interval is null
                ? null
                : OpenIssues.Find(issuesByKey[component.Key], services);
            var health = HealthCalculator.Evaluate(
                interval,
                last,
                openIssue is not null,
                source.Vehicle.CurrentMileage,
                today);

            reports.Add(new ComponentHealthReport(
                component.Key,
                component.Name,
                component.Group,
                health.Status,
                health.LifeRemaining,
                latest?.PerformedOn,
                latest?.Mileage,
                last is null ? null : interval?.DueOn(last),
                last is null ? null : interval?.DueAtMileage(last),
                interval?.Miles,
                interval?.Months,
                IsCustomInterval: intervalOverride is not null,
                services.Sum(service => service.Cost),
                openIssue));
        }

        var summary = HealthSummary.Count(
            reports
                .Where(report => report.Group != ComponentGroup.Untracked)
                .Select(report => new ComponentHealth(report.Status, report.LifeRemaining)));

        var attention = BuildAttention(reports, source.Renewals, today);

        return new VehicleHealth(
            source.Vehicle.CurrentMileage,
            summary,
            reports,
            attention);
    }

    /// <summary>
    /// docs/domain.md Needs attention order: every NeedsRepair, then Overdue, then
    /// DueSoon. Within one status components come first (ascending life
    /// remaining, then key), then renewals (nearest expiry, then id). Good,
    /// NoData and untracked entries never appear; the summary counts only
    /// components, so renewal entries never change it.
    /// </summary>
    private static AttentionEntry[] BuildAttention(
        IReadOnlyList<ComponentHealthReport> reports,
        IReadOnlyList<Renewal> renewals,
        DateOnly today)
    {
        var components = reports
            .Where(report => AttentionOrder.IsAttention(report.Status))
            .Select(report => new AttentionRow(
                Rank: AttentionOrder.Rank(report.Status!.Value),
                KindOrder: ComponentKindOrder,
                SortValue: report.LifeRemaining ?? 0,
                Key: report.Key,
                Entry: new AttentionEntry(
                    "component",
                    report.Key,
                    report.Name,
                    report.Status!.Value)));

        var renewalRows = renewals
            .Select(renewal => (Renewal: renewal, Status: RenewalStatusCalculator.Evaluate(renewal.ExpiresOn, today)))
            .Where(row => row.Status != RenewalStatus.Good)
            .Select(row =>
            {
                var status = ToAttentionStatus(row.Status);

                return new AttentionRow(
                    Rank: AttentionOrder.Rank(status),
                    KindOrder: RenewalKindOrder,
                    // The nearest expiry is the most urgent renewal.
                    SortValue: row.Renewal.ExpiresOn.DayNumber,
                    Key: row.Renewal.Id.ToString(),
                    Entry: new AttentionEntry(
                        "renewal",
                        row.Renewal.Id.ToString(),
                        row.Renewal.Type.ToString(),
                        status));
            });

        return components
            .Concat(renewalRows)
            .OrderBy(row => row.Rank)
            .ThenBy(row => row.KindOrder)
            .ThenBy(row => row.SortValue)
            .ThenBy(row => row.Key, StringComparer.Ordinal)
            .Select(row => row.Entry)
            .ToArray();
    }

    /// <summary>docs/domain.md: within one status, components precede renewals.</summary>
    private const int ComponentKindOrder = 0;

    private const int RenewalKindOrder = 1;

    /// <summary>
    /// Renewals are only ever Good, DueSoon or Overdue, so they reuse the
    /// component status and ordering tables instead of duplicating them.
    /// </summary>
    private static HealthStatus ToAttentionStatus(RenewalStatus status) => status switch
    {
        RenewalStatus.Overdue => HealthStatus.Overdue,
        RenewalStatus.DueSoon => HealthStatus.DueSoon,
        _ => HealthStatus.Good,
    };

    /// <summary>One candidate row; the ordering fields keep the merge readable.</summary>
    private sealed record AttentionRow(
        int Rank,
        int KindOrder,
        double SortValue,
        string Key,
        AttentionEntry Entry);

    /// <summary>
    /// docs/domain.md: the latest service point is the newest performed_on, then
    /// highest mileage, then newest created_at, then id.
    /// </summary>
    private static ComponentServiceEntry? LatestService(
        IReadOnlyList<ComponentServiceEntry> services) =>
        services
            .OrderByDescending(service => service.PerformedOn)
            .ThenByDescending(service => service.Mileage)
            .ThenByDescending(service => service.CreatedAt)
            .ThenByDescending(service => service.RecordId)
            .FirstOrDefault();

    /// <summary>
    /// docs/domain.md: an override replaces both dimensions of the catalog
    /// default, so a null dimension switches that side of the interval off.
    /// </summary>
    private static ServiceInterval EffectiveInterval(
        CatalogComponent component,
        IntervalOverride? intervalOverride) =>
        intervalOverride is null
            ? ServiceInterval.Create(
                component.DefaultIntervalMiles,
                component.DefaultIntervalMonths)
            : ServiceInterval.Create(
                intervalOverride.IntervalMiles,
                intervalOverride.IntervalMonths);
}
