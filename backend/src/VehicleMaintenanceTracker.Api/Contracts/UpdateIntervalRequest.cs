namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>
/// Payload for a custom service interval on a tracked component. At least one
/// dimension must be present; the override replaces both catalog defaults, so a
/// null dimension switches that side of the interval off.
/// </summary>
public sealed record UpdateIntervalRequest
{
    /// <summary>Custom mile interval, 500-200,000, or null to disable miles.</summary>
    public int? IntervalMiles { get; init; }

    /// <summary>Custom month interval, 1-120, or null to disable months.</summary>
    public int? IntervalMonths { get; init; }
}
