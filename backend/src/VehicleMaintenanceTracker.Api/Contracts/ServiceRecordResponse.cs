namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>One logged service job.</summary>
/// <param name="Id">UUIDv7 record id.</param>
/// <param name="PerformedOn">Calendar day the work happened.</param>
/// <param name="Mileage">Odometer reading when the work happened.</param>
/// <param name="Title">Short title.</param>
/// <param name="Category">Maintenance, Repair, Inspection, Upgrade, Cosmetic or Other.</param>
/// <param name="Cost">Cost in dollars.</param>
/// <param name="Shop">Optional shop.</param>
/// <param name="Notes">Optional notes.</param>
/// <param name="ComponentKeys">Catalog keys covered by the job, in request order.</param>
/// <param name="CreatedAt">When the record was created, in UTC.</param>
/// <param name="UpdatedAt">When the record was last updated, in UTC.</param>
public sealed record ServiceRecordResponse(
    Guid Id,
    DateOnly PerformedOn,
    int Mileage,
    string Title,
    string Category,
    decimal Cost,
    string? Shop,
    string? Notes,
    IReadOnlyList<string> ComponentKeys,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
