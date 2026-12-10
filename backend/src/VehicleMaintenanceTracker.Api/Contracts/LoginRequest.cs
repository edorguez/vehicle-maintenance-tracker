using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for signing in with an existing account.</summary>
public sealed record LoginRequest
{
    /// <summary>Email address used at registration.</summary>
    [Required, EmailAddress, StringLength(256)]
    public required string Email { get; init; }

    /// <summary>
    /// Password. The policy is enforced at registration; the length cap here
    /// stops an unauthenticated request from forcing unbounded hashing work.
    /// </summary>
    [Required, StringLength(128)]
    public required string Password { get; init; }
}
