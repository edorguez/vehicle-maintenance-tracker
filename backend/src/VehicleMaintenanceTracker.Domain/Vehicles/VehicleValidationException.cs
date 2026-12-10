namespace VehicleMaintenanceTracker.Domain.Vehicles;

/// <summary>
/// Thrown when vehicle details break an invariant in docs/domain.md. The errors
/// map uses camelCase field names so the API can return them in ProblemDetails.
/// </summary>
public sealed class VehicleValidationException(IReadOnlyDictionary<string, string[]> errors)
    : Exception("The vehicle details are invalid.")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
