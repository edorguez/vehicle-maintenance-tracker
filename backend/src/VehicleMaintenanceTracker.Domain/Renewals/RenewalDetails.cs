namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>
/// Raw renewal input. Nullable members let the aggregate tell a missing required
/// value apart from an invalid one. Optional strings accept null or a blank
/// value; the aggregate trims them and stores blanks as null.
/// </summary>
public sealed record RenewalDetails(
    RenewalType? Type,
    string? Provider,
    DateOnly? ExpiresOn,
    decimal? Cost,
    string? Notes);
