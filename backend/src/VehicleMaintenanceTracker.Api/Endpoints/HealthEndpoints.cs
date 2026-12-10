using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Application.Health;
using VehicleMaintenanceTracker.Domain.Health;
using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class HealthEndpoints
{
    private const string VehiclePath = "/api/v1/vehicle";
    private const string IssuesPath = "/api/v1/vehicle/issues";

    public static IEndpointRouteBuilder MapHealthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(VehiclePath)
            .WithTags("Health")
            .RequireAuthorization();

        group.MapGet("/health", GetHealthAsync)
            .WithName("GetVehicleHealth")
            .WithSummary("Return component statuses, summary and attention for the signed-in account's car")
            .Produces<HealthResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/components/{key}/issues", ReportIssueAsync)
            .WithName("ReportComponentIssue")
            .WithSummary("Report a problem on a tracked component")
            .Produces<IssueResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("/issues/{id:guid}", DeleteIssueAsync)
            .WithName("DeleteComponentIssue")
            .WithSummary("Delete an issue, reopening the derived state if applicable")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/components/{key}/interval", SetIntervalAsync)
            .WithName("SetComponentInterval")
            .WithSummary("Set a custom service interval for a tracked component")
            .Produces<ComponentHealthResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapDelete("/components/{key}/interval", ResetIntervalAsync)
            .WithName("ResetComponentInterval")
            .WithSummary("Restore both catalog defaults for a tracked component's interval")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<Results<Ok<HealthResponse>, ProblemHttpResult, UnauthorizedHttpResult>>
        GetHealthAsync(
            ClaimsPrincipal principal,
            HttpContext context,
            GetVehicleHealth getVehicleHealth,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var health = await getVehicleHealth.ExecuteAsync(ownerId, cancellationToken);

        return health is null
            ? VehicleNotFound(context)
            : TypedResults.Ok(ToResponse(health));
    }

    private static async Task<
        Results<Created<IssueResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        ReportIssueAsync(
            string key,
            ReportIssueRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            ReportComponentIssue reportComponentIssue,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await reportComponentIssue.ExecuteAsync(
            ownerId,
            key,
            request.Note,
            cancellationToken);

        if (result is { Status: IssueReportStatus.Success, Issue: { } issue })
        {
            return TypedResults.Created($"{IssuesPath}/{issue.Id}", ToResponse(issue));
        }

        if (result.Status == IssueReportStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        if (result.Status == IssueReportStatus.DuplicateOpenIssue)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status409Conflict,
                type: "https://tools.ietf.org/html/rfc9110#section-15.5.10",
                title: "This component already has an open issue.",
                detail: "Delete or resolve the open issue before reporting another one.",
                instance: context.Request.Path);
        }

        return VehicleNotFound(context);
    }

    private static async Task<Results<NoContent, ProblemHttpResult, UnauthorizedHttpResult>>
        DeleteIssueAsync(
            Guid id,
            ClaimsPrincipal principal,
            HttpContext context,
            DeleteComponentIssue deleteComponentIssue,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        return await deleteComponentIssue.ExecuteAsync(ownerId, id, cancellationToken)
            ? TypedResults.NoContent()
            : IssueNotFound(context);
    }

    private static async Task<
        Results<Ok<ComponentHealthResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        SetIntervalAsync(
            string key,
            UpdateIntervalRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            SetComponentInterval setComponentInterval,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await setComponentInterval.ExecuteAsync(
            ownerId,
            key,
            request.IntervalMiles,
            request.IntervalMonths,
            cancellationToken);

        if (result is { Status: IntervalWriteStatus.Success, Component: { } component })
        {
            return TypedResults.Ok(ToResponse(component));
        }

        if (result.Status == IntervalWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result.Errors));
        }

        return VehicleNotFound(context);
    }

    private static async Task<
        Results<NoContent, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        ResetIntervalAsync(
            string key,
            ClaimsPrincipal principal,
            HttpContext context,
            ResetComponentInterval resetComponentInterval,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await resetComponentInterval.ExecuteAsync(ownerId, key, cancellationToken);

        if (result.Status == IntervalResetStatus.Success)
        {
            return TypedResults.NoContent();
        }

        if (result.Status == IntervalResetStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result.Errors));
        }

        return VehicleNotFound(context);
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

    private static ProblemHttpResult IssueNotFound(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status404NotFound,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title: "No issue found.",
            detail: "The issue does not exist.",
            instance: context.Request.Path);

    private static Dictionary<string, string[]> ToValidationErrors(IssueReportResult result) =>
        result.Errors is null
            ? new Dictionary<string, string[]>()
            : new Dictionary<string, string[]>(result.Errors);

    private static Dictionary<string, string[]> ToValidationErrors(
        IReadOnlyDictionary<string, string[]>? errors) =>
        errors is null
            ? new Dictionary<string, string[]>()
            : new Dictionary<string, string[]>(errors);

    private static HealthSummaryResponse ToResponse(HealthSummary summary) =>
        new(
            summary.Good,
            summary.DueSoon,
            summary.Overdue,
            summary.NeedsRepair,
            summary.NoData);

    private static ComponentHealthResponse ToResponse(ComponentHealthReport report) =>
        new(
            report.Key,
            report.Name,
            ComponentGroupNames.ToWire(report.Group),
            report.Status?.ToString(),
            report.LifeRemaining,
            report.LastServicedOn,
            report.LastServicedMileage,
            report.DueOn,
            report.DueAtMileage,
            report.IntervalMiles,
            report.IntervalMonths,
            report.IsCustomInterval,
            report.TotalSpent,
            report.OpenIssue is null ? null : ToResponse(report.OpenIssue));

    private static AttentionItemResponse ToResponse(AttentionEntry entry) =>
        new(entry.Kind, entry.Key, entry.Label, entry.Status.ToString());

    private static IssueResponse ToResponse(ComponentIssue issue) =>
        new(issue.Id, issue.ComponentKey, issue.Note, issue.ReportedOn, issue.CreatedAt);

    private static HealthResponse ToResponse(VehicleHealth health) =>
        new(
            health.CurrentMileage,
            ToResponse(health.Summary),
            health.Components.Select(ToResponse).ToArray(),
            health.Attention.Select(ToResponse).ToArray());
}
