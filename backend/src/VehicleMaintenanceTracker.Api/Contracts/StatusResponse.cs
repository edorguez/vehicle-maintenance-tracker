namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>Status payload used to prove the web app can reach the API.</summary>
public sealed record StatusResponse(string Status, string Version);
