using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Health;

public enum IntervalWriteStatus
{
    Success,
    Invalid,
    NotFound,
}

/// <summary>The outcome of setting an interval, ready for the endpoint to map.</summary>
public sealed record IntervalWriteResult(
    IntervalWriteStatus Status,
    ComponentHealthReport? Component = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static IntervalWriteResult Success(ComponentHealthReport component) =>
        new(IntervalWriteStatus.Success, component);

    public static IntervalWriteResult Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(IntervalWriteStatus.Invalid, Errors: errors);

    public static IntervalWriteResult NotFound() =>
        new(IntervalWriteStatus.NotFound);
}

/// <summary>
/// Sets or replaces the custom interval for one tracked component of the
/// signed-in account's vehicle (US-10). The reply is the component's health
/// recalculated from the new interval, so the caller's status changes at once.
/// </summary>
public sealed class SetComponentInterval(
    IVehicleRepository vehicles,
    IVehicleHealthRepository repository,
    GetVehicleHealth getVehicleHealth)
{
    public async Task<IntervalWriteResult> ExecuteAsync(
        Guid ownerId,
        string componentKey,
        int? miles,
        int? months,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return IntervalWriteResult.NotFound();
        }

        IntervalOverride interval;
        try
        {
            var existing = await repository.FindIntervalOverrideAsync(
                vehicle.Id,
                componentKey.Trim(),
                cancellationToken);

            if (existing is null)
            {
                interval = IntervalOverride.Create(
                    vehicle.Id,
                    componentKey,
                    miles,
                    months);
                repository.Add(interval);
            }
            else
            {
                // A stored override is always for a tracked key, so only the
                // dimensions need checking when replacing the values.
                interval = existing;
                interval.Replace(miles, months);
            }
        }
        catch (IntervalOverrideValidationException exception)
        {
            return IntervalWriteResult.Invalid(exception.Errors);
        }

        await repository.SaveChangesAsync(cancellationToken);

        // Status is calculated on read, so recalculate rather than patching the
        // response by hand. The write has already committed.
        var health = await getVehicleHealth.ExecuteAsync(ownerId, cancellationToken);
        var report = health?.Components
            .FirstOrDefault(component => string.Equals(
                component.Key,
                interval.ComponentKey,
                StringComparison.Ordinal));

        return report is null
            ? IntervalWriteResult.NotFound()
            : IntervalWriteResult.Success(report);
    }
}
