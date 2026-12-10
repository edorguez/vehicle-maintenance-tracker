using Microsoft.Extensions.Options;
using System.Threading.RateLimiting;

namespace VehicleMaintenanceTracker.Api.RateLimiting;

/// <summary>
/// Limits credential attempts per account. The browser talks to the API through
/// the Next.js proxy, and that proxy passes on any client-supplied
/// X-Forwarded-For, so a forwarded address is not a trustworthy partition key.
/// The account email (or a fixed key for the shared demo account) is derived
/// from the request body instead, and Identity lockout still caps guesses per
/// account. A process-wide session budget lives in Program.cs.
/// </summary>
public sealed class AuthAttemptLimiter : IDisposable
{
    private readonly AuthRateLimitingOptions options;
    private readonly PartitionedRateLimiter<string> limiter;

    public AuthAttemptLimiter(IOptions<AuthRateLimitingOptions> options)
    {
        this.options = options.Value;
        limiter = PartitionedRateLimiter.Create<string, string>(key =>
            RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = this.options.PermitLimit,
                QueueLimit = 0,
                Window = this.options.Window,
            }));
    }

    public async Task<AuthAttemptResult> AcquireAsync(
        string key,
        CancellationToken cancellationToken)
    {
        using var lease = await limiter.AcquireAsync(key, 1, cancellationToken);

        if (lease.IsAcquired)
        {
            return AuthAttemptResult.Allowed;
        }

        var retryAfter = lease.TryGetMetadata(MetadataName.RetryAfter, out var value)
            ? value
            : options.Window;

        return new AuthAttemptResult(IsAllowed: false, retryAfter);
    }

    /// <summary>Registration gets its own bucket so it cannot lock an account out of sign-in.</summary>
    public static string RegisterKey(string email) => $"register:{Normalise(email)}";

    public static string LoginKey(string email) => $"login:{Normalise(email)}";

    public const string DemoKey = "demo";

    private static string Normalise(string email) => email.Trim().ToUpperInvariant();

    public void Dispose() => limiter.Dispose();
}

public sealed record AuthAttemptResult(bool IsAllowed, TimeSpan RetryAfter)
{
    public static AuthAttemptResult Allowed { get; } = new(IsAllowed: true, TimeSpan.Zero);
}
