using VehicleMaintenanceTracker.Domain.Issues;
using VehicleMaintenanceTracker.Domain.Renewals;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// Everything the health calculation needs for one vehicle, loaded in a fixed
/// number of queries so the read never becomes an N+1 over components.
/// </summary>
public sealed record HealthSource(
    Vehicle Vehicle,
    IReadOnlyList<ComponentServiceEntry> Services,
    IReadOnlyList<ComponentIssue> Issues,
    IReadOnlyList<IntervalOverride> IntervalOverrides,
    IReadOnlyList<Renewal> Renewals);

/// <summary>One service record joined to one component it covered.</summary>
public sealed record ComponentServiceEntry(
    Guid RecordId,
    string ComponentKey,
    DateOnly PerformedOn,
    int Mileage,
    DateTimeOffset CreatedAt,
    decimal Cost);
