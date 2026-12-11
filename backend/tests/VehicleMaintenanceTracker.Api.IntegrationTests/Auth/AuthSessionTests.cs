using System.Net;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

[Collection(AuthTestCollection.Name)]
public sealed class AuthSessionTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Me_WhenSignedOut_Returns401WithoutRedirecting()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await client.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False((int)response.StatusCode is >= 300 and < 400);
    }

    [Fact]
    public async Task ProtectedEndpoint_WhenSignedOut_Returns401WithoutAnHtmlLoginRedirect()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await client.GetAsync(
            "/api/v1/vehicle", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        // docs/api.md: "API requests are never redirected to an HTML login page."
        // A 401 that still advertises Identity's /Account/Login path in Location
        // breaks that promise and leaks the internal host through the web proxy.
        Assert.False(
            response.Headers.Contains("Location"),
            $"Unexpected Location header: {response.Headers.Location}");
    }

    [Fact]
    public async Task Me_ReturnsTheSignedInAccountOnly()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var firstClient = AuthTestClient.Create(factory);
        using var secondClient = AuthTestClient.Create(factory);

        using var firstRegistration = await AuthTestClient.RegisterAsync(firstClient, UniqueEmail("first"));
        using var secondRegistration = await AuthTestClient.RegisterAsync(secondClient, UniqueEmail("second"));
        var firstUser = await AuthTestClient.ReadUserAsync(firstRegistration);
        var secondUser = await AuthTestClient.ReadUserAsync(secondRegistration);

        Assert.NotEqual(firstUser.Id, secondUser.Id);

        using var firstMe = await firstClient.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);
        using var secondMe = await secondClient.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);

        Assert.Equal(firstUser.Id, (await AuthTestClient.ReadUserAsync(firstMe)).Id);
        Assert.Equal(secondUser.Id, (await AuthTestClient.ReadUserAsync(secondMe)).Id);
    }

    [Fact]
    public async Task Logout_ClearsTheSession()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        using (var registration = await AuthTestClient.RegisterAsync(client, UniqueEmail("logout")))
        {
            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        }

        using var logout = await client.PostAsync(
            "/api/v1/auth/logout", content: null, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        using var me = await client.GetAsync("/api/v1/auth/me", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
    }

    [Fact]
    public async Task IdentityCookie_IsHttpOnlyStrictAndSecureOnlyOverHttps()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();

        using var httpClient = AuthTestClient.Create(factory, baseAddress: "http://localhost");
        using var httpResponse = await AuthTestClient.RegisterAsync(httpClient, UniqueEmail("cookie-http"));
        var httpCookie = AuthTestClient.ReadIdentityCookieAttributes(httpResponse);

        Assert.NotNull(httpCookie);
        Assert.Contains(httpCookie, attribute => attribute.Equals("httponly", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(httpCookie, attribute => attribute.Equals("samesite=strict", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(httpCookie, attribute => attribute.Equals("path=/", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(httpCookie, attribute => attribute.Equals("secure", StringComparison.OrdinalIgnoreCase));

        using var httpsClient = AuthTestClient.Create(factory, baseAddress: "https://localhost");
        using var httpsResponse = await AuthTestClient.RegisterAsync(httpsClient, UniqueEmail("cookie-https"));
        var httpsCookie = AuthTestClient.ReadIdentityCookieAttributes(httpsResponse);

        Assert.NotNull(httpsCookie);
        Assert.Contains(httpsCookie, attribute => attribute.Equals("secure", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Session_SurvivesAnApiRestart()
    {
        var email = UniqueEmail("restart");
        string? cookie;
        Guid userId;

        using (var firstFactory = new TestApiFactory(database.ConnectionString, database.KeysPath))
        {
            await firstFactory.MigrateDatabaseAsync();
            using var client = AuthTestClient.Create(firstFactory);
            using var registration = await AuthTestClient.RegisterAsync(client, email);

            Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
            userId = (await AuthTestClient.ReadUserAsync(registration)).Id;
            cookie = AuthTestClient.ReadIdentityCookie(registration);
        }

        Assert.NotNull(cookie);

        // A second host with the same Data Protection key ring stands in for a restarted API.
        using var secondFactory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await secondFactory.MigrateDatabaseAsync();
        using var restartedClient = AuthTestClient.Create(secondFactory);
        restartedClient.DefaultRequestHeaders.Add("Cookie", cookie);

        using var me = await restartedClient.GetAsync(
            "/api/v1/auth/me", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.Equal(userId, (await AuthTestClient.ReadUserAsync(me)).Id);
    }

    private static string UniqueEmail(string prefix) =>
        $"{prefix}-{Guid.NewGuid():N}@example.com";
}
