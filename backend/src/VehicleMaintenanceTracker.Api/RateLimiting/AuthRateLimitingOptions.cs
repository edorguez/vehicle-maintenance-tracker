namespace VehicleMaintenanceTracker.Api.RateLimiting;

/// <summary>
/// Limits authentication requests per client IP. Lockout already caps guesses
/// per account; this cap bounds the work one client can cause across accounts.
/// Values come from <c>Auth:RateLimiting</c> so tests can lower the limit.
/// </summary>
public sealed class AuthRateLimitingOptions
{
    public const string SectionName = "Auth:RateLimiting";
    public const string PolicyName = "auth";
    public const string SessionPolicyName = "auth-session";

    /// <summary>Requests allowed per client IP in one window.</summary>
    public int PermitLimit { get; set; } = 10;

    /// <summary>
    /// Larger budget for the safe session check. It runs on navigation, so it
    /// must not be able to exhaust the credential budget that guards sign-in.
    /// </summary>
    public int SessionPermitLimit { get; set; } = 120;

    /// <summary>Length of the fixed window.</summary>
    public TimeSpan Window { get; set; } = TimeSpan.FromMinutes(1);
}
