namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for reporting a problem on a tracked component.</summary>
public sealed record ReportIssueRequest
{
    /// <summary>What the user reported, 1-1000 characters.</summary>
    public string? Note { get; init; }
}
