using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>
/// One renewal as the API returns it. <c>Status</c> is calculated from the expiry
/// date on read, so it is never stored with the row.
/// </summary>
public sealed record RenewalView(
    Guid Id,
    RenewalType Type,
    string? Provider,
    DateOnly ExpiresOn,
    decimal? Cost,
    string? Notes,
    RenewalStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public enum RenewalWriteStatus
{
    Success,
    Invalid,
    NotFound,
}

/// <summary>The outcome of a renewal create or update, ready for the endpoint to map.</summary>
public sealed record RenewalWriteResult(
    RenewalWriteStatus Status,
    RenewalView? Renewal = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static RenewalWriteResult Success(RenewalView renewal) =>
        new(RenewalWriteStatus.Success, renewal);

    public static RenewalWriteResult Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(RenewalWriteStatus.Invalid, Errors: errors);

    public static RenewalWriteResult NotFound() => new(RenewalWriteStatus.NotFound);
}

internal static class RenewalViewFactory
{
    internal static RenewalView ToView(Renewal renewal, DateOnly today) =>
        new(
            renewal.Id,
            renewal.Type,
            renewal.Provider,
            renewal.ExpiresOn,
            renewal.Cost,
            renewal.Notes,
            RenewalStatusCalculator.Evaluate(renewal.ExpiresOn, today),
            renewal.CreatedAt,
            renewal.UpdatedAt);
}
