namespace VehicleMaintenanceTracker.Domain.Records;

/// <summary>
/// Raw service-record input. Nullable members let the aggregate tell a missing
/// required value apart from an invalid one. Optional strings accept null or a
/// blank value; the aggregate trims them and stores blanks as null.
/// </summary>
public sealed record ServiceRecordDetails(
    DateOnly? PerformedOn,
    int? Mileage,
    string? Title,
    RecordCategory? Category,
    decimal? Cost,
    string? Shop,
    string? Notes,
    IReadOnlyList<string>? ComponentKeys);
