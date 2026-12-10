using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for signing in with an existing account.</summary>
public sealed record LoginRequest
{
    /// <summary>Email address used at registration.</summary>
    [Required, EmailAddress]
    public required string Email { get; init; }

    /// <summary>Password. Policy is enforced at registration, not here.</summary>
    [Required]
    public required string Password { get; init; }
}
