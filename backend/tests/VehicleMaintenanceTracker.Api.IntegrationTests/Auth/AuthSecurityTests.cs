using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

[Collection(AuthTestCollection.Name)]
public sealed class AuthCsrfTests(AuthDatabaseFixture database)
{
    [Theory]
    [InlineData(null)]
    [InlineData("0")]
    [InlineData("")]
    public async Task UnsafeAuthRequests_WithoutValidCsrfHeader_Return403(string? csrfValue)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.CreateWithoutCsrf(factory);
        if (csrfValue is not null)
        {
            client.DefaultRequestHeaders.Add(AuthTestClient.CsrfHeaderName, csrfValue);
        }

        using var response = await AuthTestClient.RegisterAsync(client, UniqueEmail("csrf"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status403Forbidden, problem.Status);
    }

    [Fact]
    public async Task Logout_WithoutCsrfHeader_Returns403EvenWhenSignedIn()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var signedInClient = AuthTestClient.Create(factory);
        using (var registration = await AuthTestClient.RegisterAsync(signedInClient, UniqueEmail("csrf-logout")))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        // Keep the session cookie but drop the header the client normally sends.
        signedInClient.DefaultRequestHeaders.Remove(AuthTestClient.CsrfHeaderName);
        using var response = await signedInClient.PostAsync(
            "/api/v1/auth/logout", content: null, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task SafeRequests_DoNotRequireTheCsrfHeader()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.CreateWithoutCsrf(factory);

        using var response = await client.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);

        // Authenticated state, not the CSRF filter, decides the result of a safe request.
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private static string UniqueEmail(string prefix) =>
        $"{prefix}-{Guid.NewGuid():N}@example.com";
}

[Collection(AuthTestCollection.Name)]
public sealed class AuthRateLimitTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task ExcessAuthRequests_Return429WithRetryAfterProblemDetails()
    {
        const int permitLimit = 3;
        using var factory = new TestApiFactory(
            database.ConnectionString, database.KeysPath, authPermitLimit: permitLimit);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var email = UniqueEmail("limited");

        for (var request = 0; request < permitLimit; request++)
        {
            using var allowed = await AuthTestClient.LoginAsync(client, email);
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        using var response = await AuthTestClient.LoginAsync(client, email);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.True(response.Headers.Contains("Retry-After"));
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status429TooManyRequests, problem.Status);
    }

    [Fact]
    public async Task SessionRequests_AreNotCountedByTheCredentialRateLimit()
    {
        const int permitLimit = 3;
        using var factory = new TestApiFactory(
            database.ConnectionString, database.KeysPath, authPermitLimit: permitLimit);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using (var registration = await AuthTestClient.RegisterAsync(client, UniqueEmail("me-limit")))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        var loginEmail = UniqueEmail("me-limit-login");
        for (var attempt = 0; attempt < permitLimit; attempt++)
        {
            using var allowed = await AuthTestClient.LoginAsync(client, loginEmail);
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        using (var blocked = await AuthTestClient.LoginAsync(client, loginEmail))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        }

        // A page load reads the session; it must not spend a brute-force permit.
        using var me = await client.GetAsync("/api/v1/auth/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
    }

    [Fact]
    public async Task CredentialRateLimit_IgnoresSpoofedForwardedClientAddresses()
    {
        const int permitLimit = 2;
        using var factory = new TestApiFactory(
            database.ConnectionString, database.KeysPath, authPermitLimit: permitLimit);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var email = UniqueEmail("spoofed-forwarding");

        using (var first = await LoginFromAsync(client, email, "203.0.113.10"))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, first.StatusCode);
        }

        using (var second = await LoginFromAsync(client, email, "203.0.113.11"))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, second.StatusCode);
        }

        // Rotating X-Forwarded-For must not grant a fresh bucket: the proxy cannot
        // prove that value came from the connection, so the limiter ignores it.
        using var blocked = await LoginFromAsync(client, email, "203.0.113.12");

        Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
    }

    [Fact]
    public async Task CredentialRateLimit_GivesEachAccountItsOwnBucket()
    {
        const int permitLimit = 2;
        using var factory = new TestApiFactory(
            database.ConnectionString, database.KeysPath, authPermitLimit: permitLimit);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var exhausted = UniqueEmail("account-a");

        for (var attempt = 0; attempt < permitLimit; attempt++)
        {
            using var allowed = await AuthTestClient.LoginAsync(client, exhausted);
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        using (var blocked = await AuthTestClient.LoginAsync(client, exhausted))
        {
            Assert.Equal(HttpStatusCode.TooManyRequests, blocked.StatusCode);
        }

        using var otherAccount = await AuthTestClient.LoginAsync(client, UniqueEmail("account-b"));

        Assert.Equal(HttpStatusCode.Unauthorized, otherAccount.StatusCode);
    }

    private static Task<HttpResponseMessage> LoginFromAsync(
        HttpClient client,
        string email,
        string forwardedFor)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(new LoginBody(email, "Demo!2345")),
        };
        request.Headers.Add("X-Forwarded-For", forwardedFor);

        return client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private static string UniqueEmail(string prefix) =>
        $"{prefix}-{Guid.NewGuid():N}@example.com";
}
