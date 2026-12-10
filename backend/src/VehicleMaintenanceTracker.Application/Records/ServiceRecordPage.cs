using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

/// <summary>docs/api.md: items, page, pageSize and the total before paging.</summary>
public sealed record ServiceRecordPage(
    IReadOnlyList<ServiceRecord> Items,
    int Page,
    int PageSize,
    int Total);
