using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Scalar.AspNetCore;
using VehicleMaintenanceTracker.Api.Endpoints;
using VehicleMaintenanceTracker.Api.Health;
using VehicleMaintenanceTracker.Api.Middleware;
using VehicleMaintenanceTracker.Api.RateLimiting;
using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;
using VehicleMaintenanceTracker.Infrastructure.Persistence;
using VehicleMaintenanceTracker.Infrastructure.Seeding;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options =>
    options.CustomizeProblemDetails = ProblemDetailsCamelCase.Apply);
builder.Services.AddOpenApi();
// Enables data-annotation validation on minimal API request bodies (ASP.NET Core 10+).
builder.Services.AddValidation();

// The browser reaches the API through the Next.js rewrite, so the socket peer is
// the web container. Trust that single forwarded hop so rate limiting and the
// cookie scheme use the real client. The API is published on localhost only; if
// it is ever exposed directly, replace the cleared lists with the proxy addresses.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownProxies.Clear();
    options.KnownIPNetworks.Clear();
});

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Connection string 'Default' is not configured.");

builder.Services.AddDbContext<VehicleMaintenanceTrackerDbContext>(options =>
    options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention());

// docs/domain.md: calendar rules use the UTC clock, injected so domain tests are deterministic.
builder.Services.AddSingleton(TimeProvider.System);

builder.Services.AddScoped<IVehicleRepository, VehicleRepository>();
builder.Services.AddScoped<CreateVehicle>();
builder.Services.AddScoped<GetVehicle>();
builder.Services.AddScoped<UpdateVehicle>();
builder.Services.AddScoped<IServiceRecordRepository, ServiceRecordRepository>();
builder.Services.AddScoped<CreateServiceRecord>();
builder.Services.AddScoped<ListServiceRecords>();
builder.Services.AddScoped<GetServiceRecord>();
builder.Services.AddScoped<UpdateServiceRecord>();
builder.Services.AddScoped<DeleteServiceRecord>();

builder.Services.AddAuthorization();

builder.Services
    .AddIdentityCore<ApplicationUser>(options =>
    {
        // docs/domain.md: password 8-128 characters with upper, lower, digit and symbol.
        options.Password.RequiredLength = 8;
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = true;
        options.User.RequireUniqueEmail = true;

        // SPEC.md security: lockout after 5 failures for 5 minutes.
        options.Lockout.AllowedForNewUsers = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
    })
    .AddEntityFrameworkStores<VehicleMaintenanceTrackerDbContext>()
    .AddSignInManager();

builder.Services
    .AddAuthentication(IdentityConstants.ApplicationScheme)
    .AddIdentityCookies();

builder.Services.ConfigureApplicationCookie(options =>
{
    // SPEC.md security: HttpOnly, SameSite=Strict, Path=/, Secure when served over HTTPS.
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
    options.Cookie.Path = "/";
});

builder.Services.Configure<AuthRateLimitingOptions>(
    builder.Configuration.GetSection(AuthRateLimitingOptions.SectionName));

// SPEC.md: the demo account is seeded only where Demo__Enabled=true.
builder.Services.Configure<DemoOptions>(builder.Configuration.GetSection(DemoOptions.SectionName));
builder.Services.AddScoped<DemoUserSeeder>();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy(AuthRateLimitingOptions.PolicyName, httpContext =>
    {
        var auth = httpContext.RequestServices
            .GetRequiredService<IOptions<AuthRateLimitingOptions>>().Value;

        return ClientPartition(httpContext, auth.PermitLimit, auth.Window);
    });

    options.AddPolicy(AuthRateLimitingOptions.SessionPolicyName, httpContext =>
    {
        var auth = httpContext.RequestServices
            .GetRequiredService<IOptions<AuthRateLimitingOptions>>().Value;

        return ClientPartition(httpContext, auth.SessionPermitLimit, auth.Window);
    });

    options.OnRejected = async (context, _) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        }

        await ApiProblems.WriteAsync(
            context.HttpContext,
            StatusCodes.Status429TooManyRequests,
            "https://tools.ietf.org/html/rfc6585#section-4",
            "Too many requests.",
            "Too many authentication attempts. Try again later.");
    };
});

// Partition on the client IP only: a path would be an unbounded, attacker-chosen
// key. Forwarded headers above turn the proxy peer into the real browser address.
static RateLimitPartition<string> ClientPartition(
    HttpContext httpContext,
    int permitLimit,
    TimeSpan window) =>
    RateLimitPartition.GetFixedWindowLimiter(
        httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            AutoReplenishment = true,
            PermitLimit = permitLimit,
            QueueLimit = 0,
            Window = window,
        });

builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);

// Compose mounts a volume at this path so sessions survive an API restart.
var dataProtection = builder.Services.AddDataProtection();
var keysPath = builder.Configuration["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(keysPath))
{
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysPath));
}

var app = builder.Build();

// SPEC.md: the API applies migrations and seeds the demo account on startup.
// Tests that do not need a database set Database:MigrateOnStartup=false.
if (app.Configuration.GetValue("Database:MigrateOnStartup", defaultValue: true))
{
    await using var scope = app.Services.CreateAsyncScope();
    var services = scope.ServiceProvider;

    await services
        .GetRequiredService<VehicleMaintenanceTrackerDbContext>()
        .Database.MigrateAsync();

    if (services.GetRequiredService<IOptions<DemoOptions>>().Value.Enabled)
    {
        await services.GetRequiredService<DemoUserSeeder>().EnsureSeededUserAsync();
    }
}

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();

// Runs before rate limiting so a rejected request cannot consume a permit.
app.UseMiddleware<CsrfHeaderMiddleware>();

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapOpenApi();
app.MapScalarApiReference(options => options.WithTitle("Vehicle Maintenance Tracker API"));

// Liveness only proves the process can serve requests.
app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false,
});

app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
});

app.MapStatusEndpoints();
app.MapAuthEndpoints();
app.MapCatalogEndpoints();
app.MapVehicleEndpoints();
app.MapServiceRecordEndpoints();

app.Run();

public partial class Program { }
