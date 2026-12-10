namespace VehicleMaintenanceTracker.Domain.Records;

/// <summary>
/// One component covered by a service record. docs/domain.md models this as the
/// join table service_record_components, so the key is stored next to the
/// record rather than inside a JSON column.
/// </summary>
public sealed class ServiceRecordComponent
{
    public Guid ServiceRecordId { get; set; }

    public string ComponentKey { get; set; } = string.Empty;
}
