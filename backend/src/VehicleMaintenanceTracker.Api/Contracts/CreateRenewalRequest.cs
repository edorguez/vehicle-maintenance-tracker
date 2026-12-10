using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for creating or replacing a renewal.</summary>
public sealed record CreateRenewalRequest
{
    /// <summary>Insurance, Registration, Inspection, Warranty or Other.</summary>
    [Required]
    public string? Type { get; init; }

    /// <summary>Optional provider, at most 160 characters.</summary>
    public string? Provider { get; init; }

    /// <summary>Expiry date, 1950 or later.</summary>
    [Required]
    public DateOnly? ExpiresOn { get; init; }

    /// <summary>Optional cost in dollars, 0-1,000,000.00 with at most 2 decimals.</summary>
    public decimal? Cost { get; init; }

    /// <summary>Optional notes, at most 2000 characters.</summary>
    public string? Notes { get; init; }
}
