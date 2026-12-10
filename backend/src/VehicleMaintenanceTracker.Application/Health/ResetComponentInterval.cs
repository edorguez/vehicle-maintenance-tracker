using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Health;

public enum IntervalResetStatus
{
    Success,
    Invalid,
    NotFound,
}

/// <summary>The outcome of resetting an interval, ready for the endpoint to map.</summary>
public sealed record IntervalResetResult(
    IntervalResetStatus Status,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static IntervalResetResult Success() => new(IntervalResetStatus.Success);

    public static IntervalResetResult Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(IntervalResetStatus.Invalid, errors);

    public static IntervalResetResult NotFound() => new(IntervalResetStatus.NotFound);
}

/// <summary>
/// Removes the custom interval for one tracked component, restoring both catalog
/// defaults (US-10 "reset to default"). Health re-reads the catalog, so no other
/// write is needed.
/// </summary>
public sealed class ResetComponentInterval(
    IVehicleRepository vehicles,
    IVehicleHealthRepository repository)
{
    public async Task<IntervalResetResult> ExecuteAsync(
        Guid ownerId,
        string componentKey,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return IntervalResetResult.NotFound();
        }

        string key;
        try
        {
            key = IntervalOverride.EnsureTrackedKey(componentKey);
        }
        catch (IntervalOverrideValidationException exception)
        {
            return IntervalResetResult.Invalid(exception.Errors);
        }

        var existing = await repository.FindIntervalOverrideAsync(
            vehicle.Id,
            key,
            cancellationToken);

        if (existing is not null)
        {
            repository.Remove(existing);
            await repository.SaveChangesAsync(cancellationToken);
        }

        // Deleting an override that was never set already leaves the defaults.
        return IntervalResetResult.Success();
    }
}
