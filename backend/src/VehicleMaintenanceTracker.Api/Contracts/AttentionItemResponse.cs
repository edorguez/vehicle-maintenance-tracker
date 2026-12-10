namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>One Needs attention entry. Renewals join this list in Task 22.</summary>
/// <param name="Kind">component or renewal.</param>
/// <param name="Key">Catalog key for a component, id for a renewal.</param>
/// <param name="Label">Display label.</param>
/// <param name="Status">NeedsRepair, Overdue or DueSoon.</param>
public sealed record AttentionItemResponse(
    string Kind,
    string Key,
    string Label,
    string Status);
