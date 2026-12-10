namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>
/// One renewal. <c>Status</c> is Good, DueSoon or Overdue and is calculated from
/// the expiry date on every read, never stored.
/// </summary>
public sealed record RenewalResponse(
    Guid Id,
    string Type,
    string? Provider,
    DateOnly ExpiresOn,
    decimal? Cost,
    string? Notes,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
