namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>docs/api.md: GET /renewals returns every renewal, soonest expiry first.</summary>
public sealed record RenewalListResponse(IReadOnlyList<RenewalResponse> Items);
