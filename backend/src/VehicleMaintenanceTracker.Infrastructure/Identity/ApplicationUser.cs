using Microsoft.AspNetCore.Identity;

namespace VehicleMaintenanceTracker.Infrastructure.Identity;

/// <summary>
/// An account. Ids are UUIDv7, generated when the account is created.
/// </summary>
public sealed class ApplicationUser : IdentityUser<Guid>
{
    public string DisplayName { get; set; } = string.Empty;
}
