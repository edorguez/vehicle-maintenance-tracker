namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>A reported problem on one tracked component.</summary>
/// <param name="Id">UUIDv7 issue id.</param>
/// <param name="ComponentKey">Catalog key the issue belongs to.</param>
/// <param name="Note">What the user reported.</param>
/// <param name="ReportedOn">UTC server day the issue was reported.</param>
/// <param name="CreatedAt">When the issue was created, in UTC.</param>
public sealed record IssueResponse(
    Guid Id,
    string ComponentKey,
    string Note,
    DateOnly ReportedOn,
    DateTimeOffset CreatedAt);
