namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>One page of service records and the total before paging.</summary>
public sealed record ServiceRecordPageResponse(
    IReadOnlyList<ServiceRecordResponse> Items,
    int Page,
    int PageSize,
    int Total);
