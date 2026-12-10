using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>
/// The validated list query. The endpoint checks filter values first, so this
/// record only ever holds catalog keys, defined categories and valid paging.
/// </summary>
public sealed record ServiceRecordFilter(
    string? ComponentKey,
    RecordCategory? Category,
    DateOnly? From,
    DateOnly? To,
    int Page,
    int PageSize);
