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
            GroupName(component.Group),
            component.DefaultIntervalMiles,
            component.DefaultIntervalMonths);

    /// <summary>docs/api.md: the wire value is lower-case, not the enum name.</summary>
    private static string GroupName(ComponentGroup group) => group switch
    {
        ComponentGroup.Part => "part",
        ComponentGroup.Fluid => "fluid",
        _ => "untracked",
    };
}
