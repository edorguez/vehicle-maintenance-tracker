using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for creating or replacing a service record.</summary>
public sealed record CreateServiceRecordRequest
{
    /// <summary>Date the work happened, from 1950 through UTC tomorrow.</summary>
    [Required]
    public DateOnly? PerformedOn { get; init; }

    /// <summary>Odometer reading when the work happened, 0-2,000,000 miles.</summary>
    [Required]
    public int? Mileage { get; init; }

    /// <summary>Short title, 1-120 characters.</summary>
    [Required]
    public string? Title { get; init; }

    /// <summary>Maintenance, Repair, Inspection, Upgrade, Cosmetic or Other.</summary>
    [Required]
    public string? Category { get; init; }

    /// <summary>Cost in dollars, 0-1,000,000.00 with at most 2 decimals.</summary>
    [Required]
    public decimal? Cost { get; init; }

    /// <summary>Optional shop, at most 160 characters.</summary>
    public string? Shop { get; init; }

    /// <summary>Optional notes, at most 2000 characters.</summary>
    public string? Notes { get; init; }

    /// <summary>Zero or more catalog keys; keys must exist and must not repeat.</summary>
    public IReadOnlyList<string>? ComponentKeys { get; init; }
}
