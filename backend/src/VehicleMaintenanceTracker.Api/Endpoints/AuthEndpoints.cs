using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Api.RateLimiting;
using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class AuthEndpoints
{
    private const string MePath = "/api/v1/auth/me";

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth")
            .WithTags("Auth")
            .RequireRateLimiting(AuthRateLimitingOptions.PolicyName);

        group.MapPost("/register", RegisterAsync)
            .WithName("RegisterAccount")
            .WithSummary("Create an account and sign in")
            .Produces<AuthUserResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/login", LoginAsync)
            .WithName("Login")
            .WithSummary("Sign in with email and password")
            .Produces<AuthUserResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/logout", LogoutAsync)
            .WithName("Logout")
            .WithSummary("Clear the auth cookie")
            .RequireAuthorization()
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/me", GetMeAsync)
            .WithName("GetCurrentUser")
            .WithSummary("Return the signed-in account")
            .RequireAuthorization()
            .Produces<AuthUserResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        return app;
    }

    private static async Task<Results<Created<AuthUserResponse>, ValidationProblem, ProblemHttpResult>>
        RegisterAsync(
            RegisterRequest request,
            HttpContext context,
            UserManager<ApplicationUser> userManager,
            SignInManager<ApplicationUser> signInManager,
            CancellationToken cancellationToken)
    {
        var email = request.Email.Trim();
        var user = new ApplicationUser
        {
            Id = Guid.CreateVersion7(),
            DisplayName = request.DisplayName.Trim(),
            Email = email,
            UserName = email,
        };

        IdentityResult result;
        try
        {
            result = await userManager.CreateAsync(user, request.Password);
        }
        catch (DbUpdateException exception) when (PostgresErrors.IsUniqueViolation(exception))
        {
            // Two concurrent registrations can both pass Identity's uniqueness
            // check; the unique UserNameIndex then rejects the second insert.
            return DuplicateAccount(context);
        }

        if (!result.Succeeded)
        {
            return HasDuplicateAccount(result)
                ? DuplicateAccount(context)
                : TypedResults.ValidationProblem(ToValidationErrors(result));
        }

        // docs/api.md: registration signs the account in.
        await signInManager.SignInAsync(user, isPersistent: false);

        return TypedResults.Created(MePath, ToResponse(user, hasVehicle: false));
    }

    private static async Task<Results<Ok<AuthUserResponse>, ProblemHttpResult>> LoginAsync(
        LoginRequest request,
        HttpContext context,
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        var user = await userManager.FindByEmailAsync(request.Email.Trim());

        if (user is not null)
        {
            var result = await signInManager.PasswordSignInAsync(
                user,
                request.Password,
                isPersistent: false,
                lockoutOnFailure: true);

            if (result.Succeeded)
            {
                var hasVehicle = await vehicles.ExistsForOwnerAsync(user.Id, cancellationToken);
                return TypedResults.Ok(ToResponse(user, hasVehicle));
            }
        }

        // docs/api.md: unknown email, wrong password and lockout share one generic message.
        return TypedResults.Problem(
            statusCode: StatusCodes.Status401Unauthorized,
            title: "Invalid email or password.",
            detail: "Check the email and password and try again.",
            instance: context.Request.Path);
    }

    private static async Task<NoContent> LogoutAsync(SignInManager<ApplicationUser> signInManager)
    {
        await signInManager.SignOutAsync();

        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<AuthUserResponse>, UnauthorizedHttpResult>> GetMeAsync(
        ClaimsPrincipal principal,
        UserManager<ApplicationUser> userManager,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        var user = await userManager.GetUserAsync(principal);

        return user is null
            ? TypedResults.Unauthorized()
            : TypedResults.Ok(ToResponse(
                user,
                await vehicles.ExistsForOwnerAsync(user.Id, cancellationToken)));
    }

    private static AuthUserResponse ToResponse(ApplicationUser user, bool hasVehicle) =>
        new(
            user.Id,
            user.Email ?? string.Empty,
            user.DisplayName,
            hasVehicle,
            // Task 7 marks the seeded demo account.
            IsDemo: false);

    private static bool HasDuplicateAccount(IdentityResult result) =>
        result.Errors.Any(error => error.Code is
            nameof(IdentityErrorDescriber.DuplicateEmail) or
            nameof(IdentityErrorDescriber.DuplicateUserName));

    private static ProblemHttpResult DuplicateAccount(HttpContext context) =>
        TypedResults.Problem(
            statusCode: StatusCodes.Status409Conflict,
            title: "An account with this email already exists.",
            detail: "Sign in instead, or register with a different email address.",
            instance: context.Request.Path);

    /// <summary>Maps Identity's error codes onto camelCase field names for ProblemDetails.</summary>
    private static Dictionary<string, string[]> ToValidationErrors(IdentityResult result) =>
        result.Errors
            .GroupBy(error => FieldFor(error.Code))
            .ToDictionary(
                group => group.Key,
                group => group.Select(error => error.Description).ToArray());

    private static string FieldFor(string code) => code switch
    {
        nameof(IdentityErrorDescriber.InvalidEmail) or
        nameof(IdentityErrorDescriber.InvalidUserName) => "email",
        _ when code.StartsWith("Password", StringComparison.Ordinal) => "password",
        _ => string.Empty,
    };
}
