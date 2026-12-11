using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Scalar.AspNetCore;
using VehicleMaintenanceTracker.Api.Endpoints;
using VehicleMaintenanceTracker.Api.Health;
using VehicleMaintenanceTracker.Api.Middleware;
using VehicleMaintenanceTracker.Api.RateLimiting;
using VehicleMaintenanceTracker.Application.Health;
using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Application.Renewals;
using VehicleMaintenanceTracker.Application.Stats;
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
builder.Services.AddScoped<UpdateOdometer>();
builder.Services.AddScoped<IServiceRecordRepository, ServiceRecordRepository>();
builder.Services.AddScoped<CreateServiceRecord>();
builder.Services.AddScoped<ListServiceRecords>();
builder.Services.AddScoped<GetServiceRecord>();
builder.Services.AddScoped<UpdateServiceRecord>();
builder.Services.AddScoped<DeleteServiceRecord>();
builder.Services.AddScoped<IVehicleHealthRepository, VehicleHealthRepository>();
builder.Services.AddScoped<GetVehicleHealth>();
builder.Services.AddScoped<ReportComponentIssue>();
builder.Services.AddScoped<DeleteComponentIssue>();
builder.Services.AddScoped<SetComponentInterval>();
builder.Services.AddScoped<ResetComponentInterval>();
builder.Services.AddScoped<ICostStatsRepository, CostStatsRepository>();
builder.Services.AddScoped<GetCostStats>();
builder.Services.AddScoped<IRenewalRepository, RenewalRepository>();
builder.Services.AddScoped<GetRenewals>();
builder.Services.AddScoped<CreateRenewal>();
builder.Services.AddScoped<UpdateRenewal>();
builder.Services.AddScoped<DeleteRenewal>();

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

    // docs/api.md: authentication failures return 401 and API requests are never
    // redirected to an HTML login page. The cookie handler's defaults answer a
    // challenge with Identity's /Account/Login path in Location, which would
    // advertise a page that does not exist and leak the internal API host through
    // the web proxy. Answer with the bare status instead.
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});

builder.Services.Configure<AuthRateLimitingOptions>(
    builder.Configuration.GetSection(AuthRateLimitingOptions.SectionName));

// Credential attempts are limited per account in AuthAttemptLimiter; the
// Next.js proxy does not provide a trustworthy client address.
builder.Services.AddSingleton<AuthAttemptLimiter>();

// SPEC.md: the demo account is seeded only where Demo__Enabled=true.
builder.Services.Configure<DemoOptions>(builder.Configuration.GetSection(DemoOptions.SectionName));
builder.Services.AddScoped<DemoUserSeeder>();
builder.Services.AddScoped<DemoHistorySeeder>();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy(AuthRateLimitingOptions.GlobalPolicyName, httpContext =>
    {
        var auth = httpContext.RequestServices
            .GetRequiredService<IOptions<AuthRateLimitingOptions>>().Value;

        // The proxy connection is shared by every browser, and a client can forge
        // X-Forwarded-For, so this budget is process-wide rather than per client.
        // AuthAttemptLimiter still enforces the per-account limit.
        return RateLimitPartition.GetFixedWindowLimiter(
            "auth",
            _ => new FixedWindowRateLimiterOptions
            {
                AutoReplenishment = true,
                PermitLimit = auth.GlobalPermitLimit,
                QueueLimit = 0,
                Window = auth.Window,
            });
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
        await services.GetRequiredService<DemoHistorySeeder>().EnsureSeededHistoryAsync();
    }
}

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
app.MapHealthEndpoints();
app.MapCostStatsEndpoints();
app.MapRenewalEndpoints();

app.Run();

public partial class Program { }
