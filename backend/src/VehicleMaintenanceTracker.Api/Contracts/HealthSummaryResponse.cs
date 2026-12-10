namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Status counts over the 13 tracked components.</summary>
public sealed record HealthSummaryResponse(
    int Good,
    int DueSoon,
    int Overdue,
    int NeedsRepair,
    int NoData);
