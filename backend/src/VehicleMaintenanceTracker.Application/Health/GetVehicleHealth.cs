using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Health;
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

        var attention = reports
            .Where(report => AttentionOrder.IsAttention(report.Status))
            .OrderBy(report => AttentionOrder.Rank(report.Status!.Value))
            .ThenBy(report => report.LifeRemaining ?? 0)
            .ThenBy(report => report.Key, StringComparer.Ordinal)
            .Select(report => new AttentionEntry(
                "component",
                report.Key,
                report.Name,
                report.Status!.Value))
            .ToArray();

        return new VehicleHealth(
            source.Vehicle.CurrentMileage,
            summary,
            reports,
            attention);
    }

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
