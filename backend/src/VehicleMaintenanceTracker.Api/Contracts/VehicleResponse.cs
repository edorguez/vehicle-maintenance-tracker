namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>The signed-in account's car.</summary>
/// <param name="Id">UUIDv7 vehicle id.</param>
/// <param name="Make">Vehicle make.</param>
/// <param name="Model">Vehicle model.</param>
/// <param name="Year">Model year.</param>
/// <param name="CurrentMileage">Current odometer reading in miles.</param>
/// <param name="Nickname">Optional nickname.</param>
/// <param name="Plate">Optional plate.</param>
/// <param name="Vin">Optional VIN, stored uppercase.</param>
/// <param name="Notes">Optional notes.</param>
/// <param name="CreatedAt">When the vehicle was created, in UTC.</param>
/// <param name="UpdatedAt">When the vehicle was last updated, in UTC.</param>
public sealed record VehicleResponse(
    Guid Id,
    string Make,
    string Model,
    int Year,
    int CurrentMileage,
    string? Nickname,
    string? Plate,
    string? Vin,
    string? Notes,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
