namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>
/// One fixed catalog entry. <paramref name="Group"/> is <c>part</c>,
/// <c>fluid</c> or <c>untracked</c>; untracked defaults are null.
/// </summary>
public sealed record CatalogComponentResponse(
    string Key,
    string Name,
    string Group,
    int? DefaultIntervalMiles,
    int? DefaultIntervalMonths);
