namespace VehicleMaintenanceTracker.Domain.Health;

/// <summary>
/// The calculated health of one component. Life remaining is null when there is
/// no estimate (no service data or an untracked component).
/// </summary>
public sealed record ComponentHealth(HealthStatus? Status, double? LifeRemaining);
