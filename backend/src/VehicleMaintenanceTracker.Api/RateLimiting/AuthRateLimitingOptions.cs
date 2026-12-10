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

    /// <summary>Requests allowed per client IP in one window.</summary>
    public int PermitLimit { get; set; } = 10;

    /// <summary>Length of the fixed window.</summary>
    public TimeSpan Window { get; set; } = TimeSpan.FromMinutes(1);
}
