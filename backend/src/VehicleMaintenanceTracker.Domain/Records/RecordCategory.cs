namespace VehicleMaintenanceTracker.Domain.Records;

/// <summary>docs/domain.md: the six record categories, sent as case-sensitive strings.</summary>
public enum RecordCategory
{
    Maintenance,
    Repair,
    Inspection,
    Upgrade,
    Cosmetic,
    Other,
}
