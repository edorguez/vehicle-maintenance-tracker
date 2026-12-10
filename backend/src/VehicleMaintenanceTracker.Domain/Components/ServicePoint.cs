namespace VehicleMaintenanceTracker.Domain.Components;

/// <summary>
/// The date and odometer reading of a service that covered a component.
/// docs/domain.md picks the latest point by performed_on, then mileage, then
/// created_at, then id before the calculator runs.
/// </summary>
public sealed record ServicePoint(DateOnly PerformedOn, int Mileage);
