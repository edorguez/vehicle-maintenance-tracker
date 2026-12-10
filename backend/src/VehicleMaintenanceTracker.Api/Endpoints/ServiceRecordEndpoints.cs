using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class ServiceRecordEndpoints
{
    private const string RecordsPath = "/api/v1/service-records";

    private static readonly Dictionary<string, RecordCategory> CategoriesByName =
        Enum.GetValues<RecordCategory>()
            .ToDictionary(category => category.ToString(), StringComparer.Ordinal);

    public static IEndpointRouteBuilder MapServiceRecordEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(RecordsPath)
            .WithTags("Service records")
            .RequireAuthorization();

        group.MapPost("", CreateAsync)
            .WithName("CreateServiceRecord")
            .WithSummary("Log a service record for the signed-in account's car")
            .Produces<ServiceRecordResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("", ListAsync)
            .WithName("ListServiceRecords")
            .WithSummary("List the signed-in account's service records")
            .Produces<ServiceRecordPageResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id:guid}", GetByIdAsync)
            .WithName("GetServiceRecord")
            .WithSummary("Return one service record")
            .Produces<ServiceRecordResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{id:guid}", UpdateAsync)
            .WithName("UpdateServiceRecord")
            .WithSummary("Replace one service record")
            .Produces<ServiceRecordResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapDelete("/{id:guid}", DeleteAsync)
            .WithName("DeleteServiceRecord")
            .WithSummary("Delete one service record")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<
        Results<Created<ServiceRecordResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        CreateAsync(
            CreateServiceRecordRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            CreateServiceRecord createServiceRecord,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var categoryProblem = ValidateCategory(request.Category, out var category);

        if (categoryProblem is not null)
        {
            return categoryProblem;
        }

        var result = await createServiceRecord.ExecuteAsync(
            ownerId,
            ToDetails(request, category),
            cancellationToken);

        if (result is { Status: ServiceRecordWriteStatus.Success, Record: { } record })
        {
            return TypedResults.Created($"{RecordsPath}/{record.Id}", ToResponse(record));
        }

        if (result.Status == ServiceRecordWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return VehicleNotFound(context);
    }

    private static async Task<
        Results<Ok<ServiceRecordResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        UpdateAsync(
            Guid id,
            CreateServiceRecordRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            UpdateServiceRecord updateServiceRecord,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var categoryProblem = ValidateCategory(request.Category, out var category);

        if (categoryProblem is not null)
        {
            return categoryProblem;
        }

        var result = await updateServiceRecord.ExecuteAsync(
            ownerId,
            id,
            ToDetails(request, category),
            cancellationToken);

        if (result is { Status: ServiceRecordWriteStatus.Success, Record: { } record })
        {
            return TypedResults.Ok(ToResponse(record));
        }

        if (result.Status == ServiceRecordWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return RecordNotFound(context);
    }

    private static async Task<Results<Ok<ServiceRecordResponse>, ProblemHttpResult, UnauthorizedHttpResult>>
        GetByIdAsync(
            Guid id,
            ClaimsPrincipal principal,
            HttpContext context,
            GetServiceRecord getServiceRecord,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var record = await getServiceRecord.ExecuteAsync(ownerId, id, cancellationToken);

        return record is null
            ? RecordNotFound(context)
            : TypedResults.Ok(ToResponse(record));
    }

    private static async Task<Results<NoContent, ProblemHttpResult, UnauthorizedHttpResult>>
        DeleteAsync(
            Guid id,
            ClaimsPrincipal principal,
            HttpContext context,
            DeleteServiceRecord deleteServiceRecord,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        return await deleteServiceRecord.ExecuteAsync(ownerId, id, cancellationToken)
            ? TypedResults.NoContent()
            : RecordNotFound(context);
    }

    private static async Task<
        Results<Ok<ServiceRecordPageResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        ListAsync(
            ClaimsPrincipal principal,
            HttpContext context,
            ListServiceRecords listServiceRecords,
            CancellationToken cancellationToken,
            [FromQuery] string? component = null,
            [FromQuery] string? category = null,
            [FromQuery] DateOnly? from = null,
            [FromQuery] DateOnly? to = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        RecordCategory? categoryFilter = null;

        if (component is not null && !ComponentCatalog.TryGet(component, out _))
        {
            errors["component"] = [$"Unknown component key '{component}'."];
        }

        if (category is not null)
        {
            if (TryParseCategory(category, out var parsedCategory))
            {
                categoryFilter = parsedCategory;
            }
            else
            {
                errors["category"] = [InvalidCategoryMessage];
            }
        }

        if (from > to)
        {
            errors["from"] = ["From must be on or before to."];
        }

        if (page < 1)
        {
            errors["page"] = ["Page must be at least 1."];
        }

        if (pageSize is < 1 or > 100)
        {
            errors["pageSize"] = ["Page size must be between 1 and 100."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var recordsPage = await listServiceRecords.ExecuteAsync(
            ownerId,
            new ServiceRecordFilter(component, categoryFilter, from, to, page, pageSize),
            cancellationToken);

        return recordsPage is null
            ? VehicleNotFound(context)
            : TypedResults.Ok(ToPageResponse(recordsPage));
    }

    private static string InvalidCategoryMessage =>
        $"Category must be one of: {string.Join(", ", CategoriesByName.Keys)}.";

    /// <summary>docs/api.md: enum values are case-sensitive strings, so "repair" is invalid.</summary>
    private static bool TryParseCategory(string? value, out RecordCategory category)
    {
        category = default;
        return value is not null && CategoriesByName.TryGetValue(value, out category);
    }

    private static ValidationProblem? ValidateCategory(string? value, out RecordCategory category)
    {
        if (TryParseCategory(value, out category))
        {
            return null;
        }

        return TypedResults.ValidationProblem(
            new Dictionary<string, string[]> { ["category"] = [InvalidCategoryMessage] });
    }

    private static ServiceRecordDetails ToDetails(
        CreateServiceRecordRequest request,
        RecordCategory category) =>
        new(
            request.PerformedOn,
            request.Mileage,
            request.Title,
            category,
            request.Cost,
            request.Shop,
            request.Notes,
            request.ComponentKeys);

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

    private static ProblemHttpResult RecordNotFound(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status404NotFound,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title: "No service record found.",
            detail: "The service record does not exist.",
            instance: context.Request.Path);

    private static Dictionary<string, string[]> ToValidationErrors(ServiceRecordWriteResult result) =>
        result.Errors is null
            ? new Dictionary<string, string[]>()
            : new Dictionary<string, string[]>(result.Errors);

    private static ServiceRecordPageResponse ToPageResponse(ServiceRecordPage page) =>
        new(
            page.Items.Select(ToResponse).ToArray(),
            page.Page,
            page.PageSize,
            page.Total);

    private static ServiceRecordResponse ToResponse(ServiceRecord record) =>
        new(
            record.Id,
            record.PerformedOn,
            record.Mileage,
            record.Title,
            record.Category.ToString(),
            record.Cost,
            record.Shop,
            record.Notes,
            record.ComponentKeys,
            record.CreatedAt,
            record.UpdatedAt);
}
