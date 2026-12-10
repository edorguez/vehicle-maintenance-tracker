namespace VehicleMaintenanceTracker.Domain.Issues;

/// <summary>
/// Thrown when a component issue violates the docs/domain.md invariants. The
/// errors map is keyed by camelCase field name for the API's ProblemDetails.
/// </summary>
public sealed class ComponentIssueValidationException(
    IReadOnlyDictionary<string, string[]> errors)
    : Exception("The component issue is invalid.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
