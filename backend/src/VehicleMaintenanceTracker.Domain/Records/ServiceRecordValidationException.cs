namespace VehicleMaintenanceTracker.Domain.Records;

/// <summary>
/// Thrown when a service record violates the docs/domain.md invariants. The
/// errors map is keyed by camelCase field name for the API's ProblemDetails.
/// </summary>
public sealed class ServiceRecordValidationException(
    IReadOnlyDictionary<string, string[]> errors)
    : Exception("The service record is invalid.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
