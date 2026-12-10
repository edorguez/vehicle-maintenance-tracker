using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Application.Renewals;
using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class RenewalEndpoints
{
    private const string RenewalsPath = "/api/v1/renewals";

    private static readonly Dictionary<string, RenewalType> TypesByName =
        Enum.GetValues<RenewalType>()
            .ToDictionary(type => type.ToString(), StringComparer.Ordinal);

    public static IEndpointRouteBuilder MapRenewalEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(RenewalsPath)
            .WithTags("Renewals")
            .RequireAuthorization();

        group.MapGet("", ListAsync)
            .WithName("ListRenewals")
            .WithSummary("List the signed-in account's renewals, soonest expiry first")
            .Produces<RenewalListResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("", CreateAsync)
            .WithName("CreateRenewal")
            .WithSummary("Keep a new insurance, registration, inspection or warranty expiry date")
            .Produces<RenewalResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{id:guid}", UpdateAsync)
            .WithName("UpdateRenewal")
            .WithSummary("Replace one renewal")
            .Produces<RenewalResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapDelete("/{id:guid}", DeleteAsync)
            .WithName("DeleteRenewal")
            .WithSummary("Delete one renewal")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<
        Results<Ok<RenewalListResponse>, ProblemHttpResult, UnauthorizedHttpResult>>
        ListAsync(
            ClaimsPrincipal principal,
            HttpContext context,
            GetRenewals getRenewals,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var renewals = await getRenewals.ExecuteAsync(ownerId, cancellationToken);

        return renewals is null
            ? VehicleNotFound(context)
            : TypedResults.Ok(new RenewalListResponse(renewals.Select(ToResponse).ToArray()));
    }

    private static async Task<
        Results<Created<RenewalResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        CreateAsync(
            CreateRenewalRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            CreateRenewal createRenewal,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var typeProblem = ValidateType(request.Type, out var type);

        if (typeProblem is not null)
        {
            return typeProblem;
        }

        var result = await createRenewal.ExecuteAsync(
            ownerId,
            ToDetails(request, type),
            cancellationToken);

        if (result is { Status: RenewalWriteStatus.Success, Renewal: { } renewal })
        {
            return TypedResults.Created($"{RenewalsPath}/{renewal.Id}", ToResponse(renewal));
        }

        if (result.Status == RenewalWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return VehicleNotFound(context);
    }

    private static async Task<
        Results<Ok<RenewalResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        UpdateAsync(
            Guid id,
            CreateRenewalRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            UpdateRenewal updateRenewal,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var typeProblem = ValidateType(request.Type, out var type);

        if (typeProblem is not null)
        {
            return typeProblem;
        }

        var result = await updateRenewal.ExecuteAsync(
            ownerId,
            id,
            ToDetails(request, type),
            cancellationToken);

        if (result is { Status: RenewalWriteStatus.Success, Renewal: { } renewal })
        {
            return TypedResults.Ok(ToResponse(renewal));
        }

        if (result.Status == RenewalWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return RenewalNotFound(context);
    }

    private static async Task<Results<NoContent, ProblemHttpResult, UnauthorizedHttpResult>>
        DeleteAsync(
            Guid id,
            ClaimsPrincipal principal,
            HttpContext context,
            DeleteRenewal deleteRenewal,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        return await deleteRenewal.ExecuteAsync(ownerId, id, cancellationToken)
            ? TypedResults.NoContent()
            : RenewalNotFound(context);
    }

    private static string InvalidTypeMessage =>
        $"Type must be one of: {string.Join(", ", TypesByName.Keys)}.";

    /// <summary>docs/api.md: enum values are case-sensitive strings, so "insurance" is invalid.</summary>
    private static bool TryParseType(string? value, out RenewalType type)
    {
        type = default;
        return value is not null && TypesByName.TryGetValue(value, out type);
    }

    private static ValidationProblem? ValidateType(string? value, out RenewalType type)
    {
        if (TryParseType(value, out type))
        {
            return null;
        }

        return TypedResults.ValidationProblem(
            new Dictionary<string, string[]> { ["type"] = [InvalidTypeMessage] });
    }

    private static RenewalDetails ToDetails(
        CreateRenewalRequest request,
        RenewalType type) =>
        new(type, request.Provider, request.ExpiresOn, request.Cost, request.Notes);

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

    private static ProblemHttpResult RenewalNotFound(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status404NotFound,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title: "No renewal found.",
            detail: "The renewal does not exist.",
            instance: context.Request.Path);

    private static Dictionary<string, string[]> ToValidationErrors(RenewalWriteResult result) =>
        result.Errors is null
            ? new Dictionary<string, string[]>()
            : new Dictionary<string, string[]>(result.Errors);

    private static RenewalResponse ToResponse(RenewalView renewal) =>
        new(
            renewal.Id,
            renewal.Type.ToString(),
            renewal.Provider,
            renewal.ExpiresOn,
            renewal.Cost,
            renewal.Notes,
            renewal.Status.ToString(),
            renewal.CreatedAt,
            renewal.UpdatedAt);
}
