namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>The fixed component catalog, in its documented order.</summary>
public sealed record CatalogResponse(IReadOnlyList<CatalogComponentResponse> Items);
