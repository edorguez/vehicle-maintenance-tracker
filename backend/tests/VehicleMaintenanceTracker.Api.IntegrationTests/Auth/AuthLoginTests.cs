using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

[Collection(AuthTestCollection.Name)]
public sealed class AuthLoginTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Login_WithValidCredentials_ReturnsUserAndIdentityCookie()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var registrationClient = AuthTestClient.Create(factory);
        var email = UniqueEmail("login");
        using (var registration = await AuthTestClient.RegisterAsync(registrationClient, email))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        using var client = AuthTestClient.Create(factory);
        using var response = await AuthTestClient.LoginAsync(client, email);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(AuthTestClient.ReadIdentityCookie(response));

        var user = await AuthTestClient.ReadUserAsync(response);
        Assert.Equal(email, user.Email);
        Assert.Equal("Alex Rivera", user.DisplayName);
    }

    [Fact]
    public async Task Login_WithWrongPassword_ReturnsGenericUnauthorized()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var registrationClient = AuthTestClient.Create(factory);
        var email = UniqueEmail("wrong-password");
        using (var registration = await AuthTestClient.RegisterAsync(registrationClient, email))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        using var client = AuthTestClient.Create(factory);
        using var response = await AuthTestClient.LoginAsync(client, email, password: "Wrong!2345");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Location"));

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status401Unauthorized, problem.Status);
        Assert.Equal("Invalid email or password.", problem.Title);
        Assert.DoesNotContain(email, problem.Detail ?? string.Empty, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Login_WithUnknownEmail_ReturnsTheSameGenericUnauthorized()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.LoginAsync(client, UniqueEmail("unknown"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal("Invalid email or password.", problem.Title);
    }

    [Fact]
    public async Task Login_AfterFiveFailures_LocksOutEvenTheCorrectPassword()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var registrationClient = AuthTestClient.Create(factory);
        var email = UniqueEmail("lockout");
        using (var registration = await AuthTestClient.RegisterAsync(registrationClient, email))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        using var client = AuthTestClient.Create(factory);
        for (var attempt = 0; attempt < 5; attempt++)
        {
            using var failure = await AuthTestClient.LoginAsync(client, email, password: "Wrong!2345");
            Assert.Equal(HttpStatusCode.Unauthorized, failure.StatusCode);
        }

        // Five failures trip the lockout; the correct password must not get through.
        using var lockedOut = await AuthTestClient.LoginAsync(client, email);

        Assert.Equal(HttpStatusCode.Unauthorized, lockedOut.StatusCode);
        Assert.Null(AuthTestClient.ReadIdentityCookie(lockedOut));
    }

    [Fact]
    public async Task Login_WithPasswordOverTheRegistrationMaximum_ReturnsValidationProblemForPassword()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        // Registration caps passwords at 128 characters. Login must apply the
        // same boundary before any password-hashing work is attempted.
        using var response = await AuthTestClient.LoginAsync(
            client,
            UniqueEmail("long-password"),
            password: new string('A', 129));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey("password"),
            $"Expected a 'password' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }

    private static string UniqueEmail(string prefix) =>
        $"{prefix}-{Guid.NewGuid():N}@example.com";
}
