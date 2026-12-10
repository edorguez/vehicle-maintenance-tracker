namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>docs/domain.md: the five renewal types, sent as case-sensitive strings.</summary>
public enum RenewalType
{
    Insurance,
    Registration,
    Inspection,
    Warranty,
    Other,
}
