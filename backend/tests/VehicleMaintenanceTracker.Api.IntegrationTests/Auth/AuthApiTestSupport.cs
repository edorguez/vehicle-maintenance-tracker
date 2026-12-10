using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging.Abstractions;
using Testcontainers.PostgreSql;
using VehicleMaintenanceTracker.Api.RateLimiting;
using VehicleMaintenanceTracker.Infrastructure.Persistence;
using VehicleMaintenanceTracker.Infrastructure.Seeding;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

/// <summary>
/// Starts one PostgreSQL container for every auth test class. The container is
/// expensive; the API hosts are cheap and stay per-test so each test owns its
/// cookies, rate limiter and Data Protection key ring state.
/// </summary>
public sealed class AuthDatabaseFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer database = new PostgreSqlBuilder("postgres:19").Build();

    public string ConnectionString => database.GetConnectionString();

    public string KeysPath { get; } = Path.Combine(Path.GetTempPath(), $"vmt-keys-{Guid.NewGuid():N}");

    public ValueTask InitializeAsync() =>
        new(database.StartAsync(TestContext.Current.CancellationToken));

    public async ValueTask DisposeAsync()
    {
        await database.DisposeAsync();

        if (Directory.Exists(KeysPath))
        {
            Directory.Delete(KeysPath, recursive: true);
        }
    }
}

[CollectionDefinition(Name)]
public sealed class AuthTestCollection : ICollectionFixture<AuthDatabaseFixture>
{
    public const string Name = "auth";
}

/// <summary>Points a test host at the fixture's database and key ring.</summary>
internal sealed class TestApiFactory : WebApplicationFactory<Program>
{
    /// <summary>High enough that ordinary tests never hit the auth rate limit.</summary>
    public const int GenerousAuthPermitLimit = 1000;

    private readonly string connectionString;
    private readonly string keysPath;
    private readonly int authPermitLimit;
    private readonly Action<DemoOptions>? configureDemo;
    private readonly IPAddress? connectionAddress;

    public TestApiFactory(
        string connectionString,
        string keysPath,
        int authPermitLimit = GenerousAuthPermitLimit,
        Action<DemoOptions>? demo = null,
        IPAddress? connectionAddress = null)
    {
        this.connectionString = connectionString;
        this.keysPath = keysPath;
        this.authPermitLimit = authPermitLimit;
        configureDemo = demo;
        this.connectionAddress = connectionAddress;
        Directory.CreateDirectory(keysPath);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureTestServices(services =>
        {
            // Program reads the connection string before test configuration applies,
            // so replace the registered options instead of overriding configuration.
            services.RemoveAll<DbContextOptions<VehicleMaintenanceTrackerDbContext>>();
            services.RemoveAll<VehicleMaintenanceTrackerDbContext>();
            services.AddDbContext<VehicleMaintenanceTrackerDbContext>(options =>
                options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention());

            services.Configure<AuthRateLimitingOptions>(options => options.PermitLimit = authPermitLimit);

            if (configureDemo is not null)
            {
                services.Configure(configureDemo);
            }

            // Both hosts share this directory, which is what makes a session survive a restart.
            services.Configure<KeyManagementOptions>(options =>
                options.XmlRepository = new FileSystemXmlRepository(
                    new DirectoryInfo(keysPath), NullLoggerFactory.Instance));

            if (connectionAddress is not null)
            {
                // TestServer leaves RemoteIpAddress null, so forwarded headers would be
                // ignored. Stand in for the proxy connection the compose stack provides.
                services.AddSingleton<IStartupFilter>(new RemoteAddressStartupFilter(connectionAddress));
            }
        });
    }

    public async Task MigrateDatabaseAsync()
    {
        using var scope = Services.CreateScope();
        await scope.ServiceProvider
            .GetRequiredService<VehicleMaintenanceTrackerDbContext>()
            .Database.MigrateAsync(TestContext.Current.CancellationToken);
    }
}

/// <summary>Gives TestServer requests the remote address a real proxy connection would have.</summary>
internal sealed class RemoteAddressStartupFilter(IPAddress address) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use((context, nextMiddleware) =>
        {
            context.Connection.RemoteIpAddress = address;
            return nextMiddleware(context);
        });

        next(app);
    };
}

internal static class AuthTestClient
{
    public const string CsrfHeaderName = "X-CSRF";

    /// <summary>A client that adds the CSRF header and does not follow redirects.</summary>
    public static HttpClient Create(TestApiFactory factory, string baseAddress = "http://localhost")
    {
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri(baseAddress),
            AllowAutoRedirect = false,
        });
        client.DefaultRequestHeaders.Add(CsrfHeaderName, "1");
        return client;
    }

    public static HttpClient CreateWithoutCsrf(TestApiFactory factory) =>
        factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

    public static async Task<HttpResponseMessage> RegisterAsync(
        HttpClient client,
        string email,
        string displayName = "Alex Rivera",
        string password = "Demo!2345")
    {
        return await client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterBody(displayName, email, password),
            TestContext.Current.CancellationToken);
    }

    public static async Task<HttpResponseMessage> LoginAsync(
        HttpClient client,
        string email,
        string password = "Demo!2345")
    {
        return await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginBody(email, password),
            TestContext.Current.CancellationToken);
    }

    /// <summary>Calls the demo sign-in endpoint with an empty body.</summary>
    public static async Task<HttpResponseMessage> DemoSignInAsync(HttpClient client)
    {
        return await client.PostAsync(
            "/api/v1/auth/demo",
            content: null,
            TestContext.Current.CancellationToken);
    }

    public static async Task<AuthUser> ReadUserAsync(HttpResponseMessage response)
    {
        var user = await response.Content.ReadFromJsonAsync<AuthUser>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(user);
        return user;
    }

    /// <summary>Extracts "name=value" from the Identity cookie in a response.</summary>
    public static string? ReadIdentityCookie(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var cookies))
        {
            return null;
        }

        return cookies
            .Select(cookie => cookie.Split(';', 2)[0])
            .FirstOrDefault(cookie =>
                cookie.StartsWith(".AspNetCore.Identity.Application=", StringComparison.Ordinal));
    }

    /// <summary>Returns the trimmed attribute list of the Identity cookie (everything after the first ';').</summary>
    public static string[]? ReadIdentityCookieAttributes(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var cookies))
        {
            return null;
        }

        var cookie = cookies.FirstOrDefault(value =>
            value.StartsWith(".AspNetCore.Identity.Application=", StringComparison.Ordinal));

        return cookie?.Split(';').Skip(1).Select(attribute => attribute.Trim()).ToArray();
    }
}

internal sealed record RegisterBody(string DisplayName, string Email, string Password);

internal sealed record LoginBody(string Email, string Password);

internal sealed record AuthUser(Guid Id, string Email, string DisplayName, bool HasVehicle, bool IsDemo);
