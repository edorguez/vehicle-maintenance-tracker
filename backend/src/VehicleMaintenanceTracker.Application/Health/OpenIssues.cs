using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// docs/domain.md: an issue is open while no service record for its component
/// was performed on or after the reported day and created after the issue.
/// </summary>
internal static class OpenIssues
{
    public static ComponentIssue? Find(
        IEnumerable<ComponentIssue> issues,
        IEnumerable<ComponentServiceEntry> services)
    {
        var componentServices = services.ToArray();

        return issues
            .OrderBy(issue => issue.CreatedAt)
            .FirstOrDefault(issue => !componentServices.Any(service =>
                issue.IsResolvedBy(service.PerformedOn, service.CreatedAt)));
    }
}
