using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class VehicleEndpoints
{
    private const string VehiclePath = "/api/v1/vehicle";

    public static IEndpointRouteBuilder MapVehicleEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup(VehiclePath)
            .WithTags("Vehicle")
            .RequireAuthorization();

        group.MapPost("", CreateAsync)
            .WithName("CreateVehicle")
            .WithSummary("Create the signed-in account's car")
            .Produces<VehicleResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("", GetAsync)
            .WithName("GetVehicle")
            .WithSummary("Return the signed-in account's car")
            .Produces<VehicleResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("", UpdateAsync)
            .WithName("UpdateVehicle")
            .WithSummary("Update the signed-in account's car details")
            .Produces<VehicleResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/odometer", UpdateOdometerAsync)
            .WithName("UpdateOdometer")
            .WithSummary("Correct the signed-in account's odometer reading")
            .Produces<VehicleResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static async Task<
        Results<Created<VehicleResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        CreateAsync(
            CreateVehicleRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            CreateVehicle createVehicle,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        if (request.CurrentMileage is not int currentMileage)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]>
                {
                    ["currentMileage"] = ["Mileage is required."],
                });
        }

        var result = await createVehicle.ExecuteAsync(
            ownerId,
            ToDetails(request.Make, request.Model, request.Year, request.Nickname, request.Plate, request.Vin, request.Notes),
            currentMileage,
            cancellationToken);

        if (result is { Status: VehicleWriteStatus.Success, Vehicle: { } vehicle })
        {
            return TypedResults.Created(VehiclePath, ToResponse(vehicle));
        }

        if (result.Status == VehicleWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return TypedResults.Problem(
            statusCode: StatusCodes.Status409Conflict,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.10",
            title: "This account already has a vehicle.",
            detail: "One account can track one car. Update the existing vehicle instead.",
            instance: context.Request.Path);
    }

    private static async Task<Results<Ok<VehicleResponse>, ProblemHttpResult, UnauthorizedHttpResult>>
        GetAsync(
            ClaimsPrincipal principal,
            HttpContext context,
            GetVehicle getVehicle,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var vehicle = await getVehicle.ExecuteAsync(ownerId, cancellationToken);

        return vehicle is null
            ? VehicleNotFound(context)
            : TypedResults.Ok(ToResponse(vehicle));
    }

    private static async Task<
        Results<Ok<VehicleResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        UpdateAsync(
            UpdateVehicleRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            UpdateVehicle updateVehicle,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        var result = await updateVehicle.ExecuteAsync(
            ownerId,
            ToDetails(request.Make, request.Model, request.Year, request.Nickname, request.Plate, request.Vin, request.Notes),
            cancellationToken);

        if (result is { Status: VehicleWriteStatus.Success, Vehicle: { } vehicle })
        {
            return TypedResults.Ok(ToResponse(vehicle));
        }

        if (result.Status == VehicleWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return VehicleNotFound(context);
    }

    private static async Task<
        Results<Ok<VehicleResponse>, ValidationProblem, ProblemHttpResult, UnauthorizedHttpResult>>
        UpdateOdometerAsync(
            UpdateOdometerRequest request,
            ClaimsPrincipal principal,
            HttpContext context,
            UpdateOdometer updateOdometer,
            CancellationToken cancellationToken)
    {
        if (!TryGetUserId(principal, out var ownerId))
        {
            return TypedResults.Unauthorized();
        }

        if (request.Mileage is not int mileage)
        {
            return TypedResults.ValidationProblem(
                new Dictionary<string, string[]>
                {
                    ["mileage"] = ["Mileage is required."],
                });
        }

        var result = await updateOdometer.ExecuteAsync(ownerId, mileage, cancellationToken);

        if (result is { Status: VehicleWriteStatus.Success, Vehicle: { } vehicle })
        {
            return TypedResults.Ok(ToResponse(vehicle));
        }

        if (result.Status == VehicleWriteStatus.Invalid)
        {
            return TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        return VehicleNotFound(context);
    }

    private static ProblemHttpResult VehicleNotFound(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status404NotFound,
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.5",
            title: "No vehicle found.",
            detail: "This account has not added a car yet.",
            instance: context.Request.Path);

    /// <summary>
    /// docs/domain.md: ownership comes from the signed-in account. No endpoint
    /// accepts a vehicle or owner id from the request body.
    /// </summary>
    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid ownerId)
    {
        ownerId = Guid.Empty;
        return Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out ownerId);
    }

    private static VehicleDetails ToDetails(
        string? make,
        string? model,
        int? year,
        string? nickname,
        string? plate,
        string? vin,
        string? notes) =>
        new(make, model, year, nickname, plate, vin, notes);

    private static Dictionary<string, string[]> ToValidationErrors(VehicleWriteResult result) =>
        result.Errors is null
            ? new Dictionary<string, string[]>()
            : new Dictionary<string, string[]>(result.Errors);

    private static VehicleResponse ToResponse(Vehicle vehicle) =>
        new(
            vehicle.Id,
            vehicle.Make,
            vehicle.Model,
            vehicle.Year,
            vehicle.CurrentMileage,
            vehicle.Nickname,
            vehicle.Plate,
            vehicle.Vin,
            vehicle.Notes,
            vehicle.CreatedAt,
            vehicle.UpdatedAt);
}
