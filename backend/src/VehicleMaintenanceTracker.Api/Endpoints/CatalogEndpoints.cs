using Microsoft.AspNetCore.Http.HttpResults;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class CatalogEndpoints
{
    private const string CatalogPath = "/api/v1/catalog";

    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet(CatalogPath, Get)
            .WithTags("Catalog")
            .WithName("GetCatalog")
            .WithSummary("Return the fixed component catalog")
            .RequireAuthorization()
            .Produces<CatalogResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        return app;
    }

    private static Ok<CatalogResponse> Get() =>
        TypedResults.Ok(new CatalogResponse(
            ComponentCatalog.All.Select(ToResponse).ToArray()));

    private static CatalogComponentResponse ToResponse(CatalogComponent component) =>
        new(
            component.Key,
            component.Name,
            ComponentGroupNames.ToWire(component.Group),
            component.DefaultIntervalMiles,
            component.DefaultIntervalMonths);
}
