using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using VehicleMaintenanceTracker.Infrastructure.Identity;

namespace VehicleMaintenanceTracker.Infrastructure.Seeding;

/// <summary>
/// Creates the account described in docs/domain.md when it is missing. Seeding
/// is idempotent and never resurrects data the demo user deletes; the car and
/// its history arrive in Tasks 9 and 17.
/// </summary>
public sealed class DemoUserSeeder(
    UserManager<ApplicationUser> userManager,
    IEnumerable<IPasswordValidator<ApplicationUser>> passwordValidators,
    IOptions<DemoOptions> options)
{
    /// <summary>Returns the demo account, creating it only when it does not exist.</summary>
    public async Task<ApplicationUser> EnsureSeededUserAsync()
    {
        var demo = options.Value;

        if (!demo.Enabled)
        {
            throw new InvalidOperationException("The demo account is disabled.");
        }

        var existing = await userManager.FindByEmailAsync(demo.Email);
        if (existing is not null)
        {
            return existing;
        }

        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            DisplayName = demo.DisplayName,
            Email = demo.Email,
            UserName = demo.Email,
        };

        await EnsurePasswordSatisfiesPolicyAsync(user, demo.Password);

        var result = await userManager.CreateAsync(user, demo.Password);
        if (result.Succeeded)
        {
            return user;
        }

        // Two first calls can race on a fresh database. The unique email index
        // makes one lose, and the account it wanted now exists.
        var raced = await userManager.FindByEmailAsync(demo.Email);
        if (raced is not null)
        {
            return raced;
        }

        throw new InvalidOperationException(
            "The demo account could not be seeded: "
            + string.Join("; ", result.Errors.Select(error => $"{error.Code}: {error.Description}")));
    }

    /// <summary>
    /// Validates the configured password with the same Identity validators that
    /// guard registration, so misconfiguration fails loudly instead of seeding
    /// an account that could never sign in with its documented password.
    /// </summary>
    private async Task EnsurePasswordSatisfiesPolicyAsync(ApplicationUser user, string password)
    {
        var failures = new List<string>();

        foreach (var validator in passwordValidators)
        {
            var result = await validator.ValidateAsync(userManager, user, password);
            failures.AddRange(result.Errors.Select(error => error.Description));
        }

        if (failures.Count > 0)
        {
            throw new InvalidOperationException(
                "The configured demo password does not satisfy the password policy: "
                + string.Join(" ", failures));
        }
    }
}
