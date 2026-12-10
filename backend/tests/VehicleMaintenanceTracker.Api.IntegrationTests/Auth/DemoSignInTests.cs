using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Npgsql;
using VehicleMaintenanceTracker.Infrastructure.Identity;
using VehicleMaintenanceTracker.Infrastructure.Persistence;
using VehicleMaintenanceTracker.Infrastructure.Seeding;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

/// <summary>
/// docs/domain.md: the demo account is demo@vehicle-maintenance-tracker.app /
/// Demo!2345, name "Alex Rivera", seeded only when it does not exist.
/// </summary>
[Collection(AuthTestCollection.Name)]
public sealed class DemoSignInTests(AuthDatabaseFixture database)
{
    private const string DemoEmail = "demo@vehicle-maintenance-tracker.app";
    private const string DemoPassword = "Demo!2345";
    private const string DemoDisplayName = "Alex Rivera";

    [Fact]
    public async Task DemoSignIn_WithCsrf_SignsInTheSeededDemoAccount()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.DemoSignInAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(AuthTestClient.ReadIdentityCookie(response));

        var user = await AuthTestClient.ReadUserAsync(response);
        Assert.Equal(DemoEmail, user.Email);
        Assert.Equal(DemoDisplayName, user.DisplayName);
        Assert.True(user.IsDemo);
        // docs/api.md: the vehicle arrives in Task 9.
        Assert.False(user.HasVehicle);
    }

    [Fact]
    public async Task DemoSignIn_WithoutCsrfHeader_Returns403AndCreatesNoAccount()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);
        using var client = AuthTestClient.CreateWithoutCsrf(factory);

        using var response = await AuthTestClient.DemoSignInAsync(client);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status403Forbidden, problem.Status);

        Assert.Equal(0, await CountDemoAccountsAsync(factory));
    }

    [Fact]
    public async Task DemoSignIn_WhenDemoIsDisabled_Returns404AndCreatesNoAccount()
    {
        using var factory = new TestApiFactory(
            database.ConnectionString,
            database.KeysPath,
            demo: options => options.Enabled = false);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.DemoSignInAsync(client);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status404NotFound, problem.Status);

        Assert.Equal(0, await CountDemoAccountsAsync(factory));
    }

    [Fact]
    public async Task DemoSignIn_Twice_KeepsOneAccountAndSignsInBothTimes()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);

        using var firstClient = AuthTestClient.Create(factory);
        using (var first = await AuthTestClient.DemoSignInAsync(firstClient))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var secondClient = AuthTestClient.Create(factory);
        using (var second = await AuthTestClient.DemoSignInAsync(secondClient))
        {
            Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        }

        // Seeding is idempotent: the second call must find, not duplicate, the account.
        Assert.Equal(1, await CountDemoAccountsAsync(factory));
    }

    [Fact]
    public async Task Seeding_WithPasswordOutsideTheDocumentedPolicy_ThrowsAndCreatesNothing()
    {
        // Disable the demo at startup so this test can exercise the seeder with
        // its own options instead of the host failing before the assertion runs.
        using var factory = new TestApiFactory(
            database.ConnectionString,
            database.KeysPath,
            demo: options => options.Enabled = false);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);

        using var scope = factory.Services.CreateScope();
        var seeder = new DemoUserSeeder(
            scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>(),
            scope.ServiceProvider.GetServices<IPasswordValidator<ApplicationUser>>(),
            Options.Create(new DemoOptions { Enabled = true, Password = "weak" }));

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(
            () => seeder.EnsureSeededUserAsync());

        Assert.Contains("password", exception.Message, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(0, await CountDemoAccountsAsync(factory));
    }

    [Fact]
    public async Task Login_WithTheDocumentedDemoPassword_MarksTheAccountAsDemo()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        await DeleteDemoAccountsAsync(factory);
        using var seedingClient = AuthTestClient.Create(factory);
        using (var seeded = await AuthTestClient.DemoSignInAsync(seedingClient))
        {
            Assert.Equal(HttpStatusCode.OK, seeded.StatusCode);
        }

        // The seeded password must also satisfy the identity password policy.
        using var loginClient = AuthTestClient.Create(factory);
        using var response = await AuthTestClient.LoginAsync(loginClient, DemoEmail, DemoPassword);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var user = await AuthTestClient.ReadUserAsync(response);
        Assert.True(user.IsDemo);
    }

    [Fact]
    public async Task Startup_SeedsTheDemoAccountOnAFreshDatabase()
    {
        var connectionString = await CreateFreshDatabaseAsync();
        using var factory = new TestApiFactory(connectionString, database.KeysPath);

        // Touching Services starts the host: it applies migrations and seeds demo.
        using var scope = factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var demo = await userManager.FindByEmailAsync(DemoEmail);

        Assert.NotNull(demo);
        Assert.Equal(DemoDisplayName, demo.DisplayName);
        Assert.Equal(1, await CountDemoAccountsAsync(factory));
    }

    private async Task<string> CreateFreshDatabaseAsync()
    {
        var name = $"demo_startup_{Guid.NewGuid():N}";
        var admin = new NpgsqlConnectionStringBuilder(database.ConnectionString)
        {
            Database = "postgres",
        };

        await using (var connection = new NpgsqlConnection(admin.ConnectionString))
        {
            await connection.OpenAsync(TestContext.Current.CancellationToken);
            await using var command = new NpgsqlCommand($"CREATE DATABASE \"{name}\"", connection);
            await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
        }

        return new NpgsqlConnectionStringBuilder(database.ConnectionString)
        {
            Database = name,
        }.ConnectionString;
    }

    private static async Task DeleteDemoAccountsAsync(TestApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<VehicleMaintenanceTrackerDbContext>();

        // The container database is shared, so each test starts without the
        // single documented demo account instead of depending on test order.
        await dbContext.Users
            .Where(user => user.Email == DemoEmail)
            .ExecuteDeleteAsync(TestContext.Current.CancellationToken);
    }

    private static async Task<int> CountDemoAccountsAsync(TestApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<VehicleMaintenanceTrackerDbContext>();

        return await dbContext.Users.CountAsync(
            user => user.Email == DemoEmail,
            TestContext.Current.CancellationToken);
    }
}
