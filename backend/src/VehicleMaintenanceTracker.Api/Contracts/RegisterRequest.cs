using System.ComponentModel.DataAnnotations;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Payload for creating an account. Registration signs the account in.</summary>
public sealed record RegisterRequest
{
    /// <summary>Name shown in the app, 1-80 characters.</summary>
    [Required, StringLength(80, MinimumLength = 1)]
    public required string DisplayName { get; init; }

    /// <summary>Unique email address, at most 256 characters.</summary>
    [Required, EmailAddress, StringLength(256)]
    public required string Email { get; init; }

    /// <summary>8-128 characters with upper case, lower case, digit and symbol.</summary>
    [Required, StringLength(128, MinimumLength = 8)]
    public required string Password { get; init; }
}
