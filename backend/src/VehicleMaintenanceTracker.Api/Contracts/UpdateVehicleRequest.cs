using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>
/// Payload for replacing the vehicle details. The odometer is deliberately
/// absent: only onboarding, an odometer update or a higher service record changes it.
/// </summary>
public sealed record UpdateVehicleRequest
{
    /// <summary>Vehicle make, 1-80 characters.</summary>
    [Required]
    public string? Make { get; init; }

    /// <summary>Vehicle model, 1-80 characters.</summary>
    [Required]
    public string? Model { get; init; }

    /// <summary>Model year, 1950 through the UTC next year.</summary>
    [Required]
    public int? Year { get; init; }

    /// <summary>Optional nickname, at most 80 characters.</summary>
    public string? Nickname { get; init; }

    /// <summary>Optional plate, at most 20 characters.</summary>
    public string? Plate { get; init; }

    /// <summary>Optional VIN: exactly 17 characters without I, O or Q.</summary>
    public string? Vin { get; init; }

    /// <summary>Optional notes, at most 2000 characters.</summary>
    public string? Notes { get; init; }
}
