using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Health;
using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// One component's row in GET /vehicle/health. Intervals are the catalog
/// defaults until Task 21 adds overrides, so <c>IsCustomInterval</c> stays false.
/// </summary>
public sealed record ComponentHealthReport(
    string Key,
    string Name,
    ComponentGroup Group,
    HealthStatus? Status,
    double? LifeRemaining,
    DateOnly? LastServicedOn,
    int? LastServicedMileage,
    DateOnly? DueOn,
    int? DueAtMileage,
    int? IntervalMiles,
    int? IntervalMonths,
    bool IsCustomInterval,
    decimal TotalSpent,
    ComponentIssue? OpenIssue);

public sealed record AttentionEntry(string Kind, string Key, string Label, HealthStatus Status);

/// <summary>The calculated health of the signed-in account's vehicle.</summary>
public sealed record VehicleHealth(
    int CurrentMileage,
    HealthSummary Summary,
    IReadOnlyList<ComponentHealthReport> Components,
    IReadOnlyList<AttentionEntry> Attention);
