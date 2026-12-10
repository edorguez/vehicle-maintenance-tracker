using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Application.Stats;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class CostStatsEndpoints
{
    private const string CostsPath = "/api/v1/stats/costs";

    public static IEndpointRouteBuilder MapCostStatsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet(CostsPath, GetCostStatsAsync)
            .WithTags("Costs")
            .WithName("GetCostStats")
            .WithSummary("Return service-record spending totals by category and by the last 12 calendar months")
            .RequireAuthorization()
            .Produces<CostStatsResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<Results<Ok<CostStatsResponse>, ProblemHttpResult, UnauthorizedHttpResult>>
        GetCostStatsAsync(
            ClaimsPrincipal principal,
            HttpContext context,
            GetCostStats getCostStats,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var stats = await getCostStats.ExecuteAsync(ownerId, cancellationToken);

        return stats is null
            ? VehicleNotFound(context)
            : TypedResults.Ok(ToResponse(stats));
    }

    /// <summary>
    /// docs/domain.md: ownership comes from the signed-in account. No endpoint
    /// accepts a vehicle or owner id from the request body.
    /// </summary>
    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid ownerId)
    {
        ownerId = Guid.Empty;
        return Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out ownerId);
    }

    private static ProblemHttpResult VehicleNotFound(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status404NotFound,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title: "No vehicle found.",
            detail: "This account has not added a car yet.",
            instance: context.Request.Path);

    private static CostStatsResponse ToResponse(CostStats stats) =>
        new(
            stats.TotalAllTime,
            stats.TotalLast12Months,
            stats.RecordCount,
            stats.ByCategory
                .Select(total => new CategoryTotalResponse(total.Category.ToString(), total.Total))
                .ToArray(),
            stats.ByMonth
                .Select(total => new MonthTotalResponse(
                    total.Month.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                    total.Total))
                .ToArray());
}
