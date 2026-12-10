using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Application.Health;

public enum IssueReportStatus
{
    Success,
    Invalid,
    NotFound,
    DuplicateOpenIssue,
}

/// <summary>The outcome of reporting an issue, ready for the endpoint to map.</summary>
public sealed record IssueReportResult(
    IssueReportStatus Status,
    ComponentIssue? Issue = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static IssueReportResult Success(ComponentIssue issue) =>
        new(IssueReportStatus.Success, issue);

    public static IssueReportResult Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(IssueReportStatus.Invalid, Errors: errors);

    public static IssueReportResult NotFound() =>
        new(IssueReportStatus.NotFound);

    public static IssueReportResult DuplicateOpenIssue() =>
        new(IssueReportStatus.DuplicateOpenIssue);
}

/// <summary>
/// Reports a problem on a tracked component of the signed-in account's vehicle.
/// Only one unresolved issue per component may exist (docs/domain.md).
/// </summary>
public sealed class ReportComponentIssue(
    IVehicleHealthRepository repository,
    TimeProvider timeProvider)
{
    public async Task<IssueReportResult> ExecuteAsync(
        Guid ownerId,
        string componentKey,
        string? note,
        CancellationToken cancellationToken)
    {
        var source = await repository.LoadAsync(ownerId, cancellationToken);

        if (source is null)
        {
            return IssueReportResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);

        ComponentIssue issue;
        try
        {
            issue = ComponentIssue.Create(
                Guid.CreateVersion7(),
                source.Vehicle.Id,
                componentKey,
                note,
                today,
                now);
        }
        catch (ComponentIssueValidationException exception)
        {
            return IssueReportResult.Invalid(exception.Errors);
        }

        var services = source.Services
            .Where(service => string.Equals(service.ComponentKey, issue.ComponentKey, StringComparison.Ordinal));
        var issues = source.Issues
            .Where(existing => string.Equals(existing.ComponentKey, issue.ComponentKey, StringComparison.Ordinal));

        if (OpenIssues.Find(issues, services) is not null)
        {
            return IssueReportResult.DuplicateOpenIssue();
        }

        repository.Add(issue);
        await repository.SaveChangesAsync(cancellationToken);

        return IssueReportResult.Success(issue);
    }
}
