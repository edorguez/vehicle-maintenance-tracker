namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>GET /vehicle/health: component statuses, summary and attention list.</summary>
public sealed record HealthResponse(
    int CurrentMileage,
    HealthSummaryResponse Summary,
    IReadOnlyList<ComponentHealthResponse> Components,
    IReadOnlyList<AttentionItemResponse> Attention);
