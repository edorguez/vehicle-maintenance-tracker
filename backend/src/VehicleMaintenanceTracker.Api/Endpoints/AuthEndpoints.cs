using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using VehicleMaintenanceTracker.Api.Contracts;
using VehicleMaintenanceTracker.Api.RateLimiting;
using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;
using VehicleMaintenanceTracker.Infrastructure.Persistence;
using VehicleMaintenanceTracker.Infrastructure.Seeding;

namespace VehicleMaintenanceTracker.Api.Endpoints;

public static class AuthEndpoints
{
    private const string MePath = "/api/v1/auth/me";

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth")
            .WithTags("Auth");

        // Only the endpoints that verify or create credentials spend brute-force
        // permits. /me and /logout are session operations: a page load must not
        // consume the login budget (docs/api.md, SPEC.md security).
        group.MapPost("/register", RegisterAsync)
            .WithName("RegisterAccount")
            .WithSummary("Create an account and sign in")
            .RequireRateLimiting(AuthRateLimitingOptions.PolicyName)
            .Produces<AuthUserResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/login", LoginAsync)
            .WithName("Login")
            .WithSummary("Sign in with email and password")
            .RequireRateLimiting(AuthRateLimitingOptions.PolicyName)
            .Produces<AuthUserResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/demo", DemoSignInAsync)
            .WithName("DemoSignIn")
            .WithSummary("Sign in as the seeded demo account")
            .RequireRateLimiting(AuthRateLimitingOptions.PolicyName)
            .Produces<AuthUserResponse>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/logout", LogoutAsync)
            .WithName("Logout")
            .WithSummary("Clear the auth cookie")
            .RequireAuthorization()
            .RequireRateLimiting(AuthRateLimitingOptions.PolicyName)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/me", GetMeAsync)
            .WithName("GetCurrentUser")
            .WithSummary("Return the signed-in account")
            .RequireAuthorization()
            .RequireRateLimiting(AuthRateLimitingOptions.SessionPolicyName)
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
            IOptions<DemoOptions> demoOptions,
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

        return TypedResults.Created(
            MePath,
            ToResponse(user, hasVehicle: false, demoOptions.Value));
    }

    private static async Task<Results<Ok<AuthUserResponse>, ProblemHttpResult>> LoginAsync(
        LoginRequest request,
        HttpContext context,
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IOptions<DemoOptions> demoOptions,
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
                return TypedResults.Ok(ToResponse(user, hasVehicle, demoOptions.Value));
            }
        }

        // docs/api.md: unknown email, wrong password and lockout share one generic message.
        return TypedResults.Problem(
            statusCode: StatusCodes.Status401Unauthorized,
            title: "Invalid email or password.",
            detail: "Check the email and password and try again.",
            instance: context.Request.Path);
    }

    private static async Task<Results<Ok<AuthUserResponse>, ProblemHttpResult>> DemoSignInAsync(
        HttpContext context,
        IOptions<DemoOptions> demoOptions,
        DemoUserSeeder seeder,
        SignInManager<ApplicationUser> signInManager,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        var demo = demoOptions.Value;

        if (!demo.Enabled)
        {
            return TypedResults.Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "The demo account is not available.",
                detail: "This server runs with the demo account disabled.",
                instance: context.Request.Path);
        }

        var user = await seeder.EnsureSeededUserAsync();

        // docs/api.md: one call signs in. The demo account is public by design,
        // so it signs in directly rather than spending lockout attempts on a
        // password every visitor already knows.
        await signInManager.SignInAsync(user, isPersistent: false);

        var hasVehicle = await vehicles.ExistsForOwnerAsync(user.Id, cancellationToken);
        return TypedResults.Ok(ToResponse(user, hasVehicle, demo));
    }

    private static async Task<NoContent> LogoutAsync(SignInManager<ApplicationUser> signInManager)
    {
        await signInManager.SignOutAsync();

        return TypedResults.NoContent();
    }

    private static async Task<Results<Ok<AuthUserResponse>, UnauthorizedHttpResult>> GetMeAsync(
        ClaimsPrincipal principal,
        UserManager<ApplicationUser> userManager,
        IOptions<DemoOptions> demoOptions,
        IVehicleRepository vehicles,
        CancellationToken cancellationToken)
    {
        var user = await userManager.GetUserAsync(principal);

        return user is null
            ? TypedResults.Unauthorized()
            : TypedResults.Ok(ToResponse(
                user,
                await vehicles.ExistsForOwnerAsync(user.Id, cancellationToken),
                demoOptions.Value));
    }

    private static AuthUserResponse ToResponse(
        ApplicationUser user,
        bool hasVehicle,
        DemoOptions demo) =>
        new(
            user.Id,
            user.Email ?? string.Empty,
            user.DisplayName,
            hasVehicle,
            // The single documented demo account is recognised by its configured
            // email; docs/domain.md keeps the identity tables to display_name.
            IsDemo: string.Equals(user.Email, demo.Email, StringComparison.OrdinalIgnoreCase));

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
