namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>
/// Thrown when a renewal violates the docs/domain.md invariants. The errors map
/// is keyed by camelCase field name for the API's ProblemDetails.
/// </summary>
public sealed class RenewalValidationException(IReadOnlyDictionary<string, string[]> errors)
    : Exception("The renewal is invalid.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
