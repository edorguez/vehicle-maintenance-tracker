using VehicleMaintenanceTracker.Api.Contracts;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class StatusEndpoints
{
    private static readonly string ApiVersion =
        typeof(StatusEndpoints).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";

    public static IEndpointRouteBuilder MapStatusEndpoints(this IEndpointRouteBuilder app)
    {
        // Public in docs/api.md: it proves the browser -> web rewrite -> API path works.
        app.MapGet("/api/v1/status", () => TypedResults.Ok(new StatusResponse("ok", ApiVersion)))
            .WithName("GetStatus")
            .WithSummary("API status")
            .WithDescription("Public probe used by the web app to prove the API is reachable.")
            .Produces<StatusResponse>(StatusCodes.Status200OK);

        return app;
    }
}
