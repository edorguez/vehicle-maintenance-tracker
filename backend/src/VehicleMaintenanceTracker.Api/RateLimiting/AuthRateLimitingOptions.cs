namespace VehicleMaintenanceTracker.Api.RateLimiting;

/// <summary>
/// Authentication limits. Credential attempts are keyed per account because the
/// Next.js proxy cannot supply a client address a caller cannot forge; a
/// process-wide budget bounds the total work. Values come from
/// <c>Auth:RateLimiting</c> so tests can lower the limit.
/// </summary>
public sealed class AuthRateLimitingOptions
{
    public const string SectionName = "Auth:RateLimiting";
    public const string GlobalPolicyName = "auth-global";

    /// <summary>Credential attempts allowed per account (email) in one window.</summary>
    public int PermitLimit { get; set; } = 10;

    /// <summary>
    /// Process-wide budget for auth requests. It bounds credential stuffing
    /// across many accounts and keeps session checks off the per-account limit.
    /// </summary>
    public int GlobalPermitLimit { get; set; } = 120;

    /// <summary>Length of the fixed window.</summary>
    public TimeSpan Window { get; set; } = TimeSpan.FromMinutes(1);
}
