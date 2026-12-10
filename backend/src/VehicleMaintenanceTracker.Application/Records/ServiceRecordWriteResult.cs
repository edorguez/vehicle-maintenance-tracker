using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Application.Records;

public enum ServiceRecordWriteStatus
{
    Success,
    Invalid,
    NotFound,
}

/// <summary>The outcome of a record create, ready for the endpoint to map.</summary>
public sealed record ServiceRecordWriteResult(
    ServiceRecordWriteStatus Status,
    ServiceRecord? Record = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static ServiceRecordWriteResult Success(ServiceRecord record) =>
        new(ServiceRecordWriteStatus.Success, record);

    public static ServiceRecordWriteResult Invalid(
        IReadOnlyDictionary<string, string[]> errors) =>
        new(ServiceRecordWriteStatus.Invalid, Errors: errors);

    public static ServiceRecordWriteResult NotFound() =>
        new(ServiceRecordWriteStatus.NotFound);
}
