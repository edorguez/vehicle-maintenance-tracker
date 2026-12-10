namespace VehicleMaintenanceTracker.Domain.Vehicles;

/// <summary>
/// Thrown when an interval override violates the docs/domain.md invariants. The
/// errors map is keyed by camelCase field name for the API's ProblemDetails.
/// </summary>
public sealed class IntervalOverrideValidationException(
    IReadOnlyDictionary<string, string[]> errors)
    : Exception("The interval override is invalid.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
