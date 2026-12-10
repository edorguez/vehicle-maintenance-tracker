namespace VehicleMaintenanceTracker.Domain.Components;

/// <summary>
/// One entry of the fixed component catalog. Untracked components have no
/// default interval and no health estimate.
/// </summary>
public sealed record CatalogComponent(
    string Key,
    string Name,
    ComponentGroup Group,
    int? DefaultIntervalMiles,
    int? DefaultIntervalMonths);
