using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for correcting the vehicle's current odometer reading.</summary>
public sealed record UpdateOdometerRequest
{
    /// <summary>Odometer reading in miles, 0-2,000,000.</summary>
    [Required]
    public int? Mileage { get; init; }
}
