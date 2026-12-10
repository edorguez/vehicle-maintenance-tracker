using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

[Collection(AuthTestCollection.Name)]
public sealed class AuthRegistrationTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Register_CreatesAccountAndReturnsSignedInUser()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var email = UniqueEmail("register");

        using var response = await AuthTestClient.RegisterAsync(client, email);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var user = await AuthTestClient.ReadUserAsync(response);

        Assert.NotEqual(Guid.Empty, user.Id);
        Assert.Equal(7, user.Id.Version);
        Assert.Equal(email, user.Email);
        Assert.Equal("Alex Rivera", user.DisplayName);
        Assert.False(user.HasVehicle);
        Assert.False(user.IsDemo);

        // docs/api.md: register signs the account in.
        using var me = await client.GetAsync("/api/v1/auth/me", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.Equal(user.Id, (await AuthTestClient.ReadUserAsync(me)).Id);
    }

    [Fact]
    public async Task Register_WithExistingEmail_ReturnsConflict()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        var email = UniqueEmail("duplicate");
        using var firstClient = AuthTestClient.Create(factory);
        using var secondClient = AuthTestClient.Create(factory);

        using var first = await AuthTestClient.RegisterAsync(firstClient, email);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        using var second = await AuthTestClient.RegisterAsync(secondClient, email);

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("application/problem+json", second.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Register_WithDifferentlyCasedEmail_ReturnsConflict()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var firstClient = AuthTestClient.Create(factory);
        using var secondClient = AuthTestClient.Create(factory);

        using var first = await AuthTestClient.RegisterAsync(firstClient, "Mixed.Case@Example.com");
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        using var second = await AuthTestClient.RegisterAsync(secondClient, "mixed.case@example.com");

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Theory]
    [InlineData("abcdefgh")]        // no digit, uppercase or symbol
    [InlineData("Ab!1")]            // shorter than the 8 character minimum
    [InlineData("Abcdefg1")]        // no non-alphanumeric character
    public async Task Register_WithPasswordOutsideThePolicy_ReturnsValidationProblem(string password)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.RegisterAsync(
            client, UniqueEmail("password"), password: password);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey("password"),
            $"Expected a 'password' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }

    [Fact]
    public async Task Register_WithInvalidEmail_ReturnsValidationProblem()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.RegisterAsync(client, "not-an-email");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey("email"),
            $"Expected an 'email' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }

    [Fact]
    public async Task Register_WithAWhitespaceOnlyDisplayName_ReturnsValidationProblem()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);

        using var response = await AuthTestClient.RegisterAsync(
            client,
            UniqueEmail("blank-name"),
            displayName: "   ");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.True(
            problem.Errors.ContainsKey("displayName"),
            $"Expected a 'displayName' error, got: {string.Join(", ", problem.Errors.Keys)}");
    }

    [Fact]
    public async Task Register_ConcurrentDuplicates_ReturnConflictInsteadOfServerError()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        var email = UniqueEmail("concurrent");

        var requests = Enumerable
            .Range(0, 8)
            .Select(index => RegisterInParallelAsync(factory, email, index));

        var statuses = await Task.WhenAll(requests);

        Assert.Equal(1, statuses.Count(status => status == HttpStatusCode.Created));
        Assert.All(
            statuses,
            status => Assert.True(
                status is HttpStatusCode.Created or HttpStatusCode.Conflict,
                $"Expected 201 or 409 but got {(int)status}."));
    }

    private static async Task<HttpStatusCode> RegisterInParallelAsync(
        TestApiFactory factory,
        string email,
        int index)
    {
        using var client = AuthTestClient.Create(factory);
        using var response = await AuthTestClient.RegisterAsync(
            client, email, displayName: $"Racer {index}");

        return response.StatusCode;
    }

    private static string UniqueEmail(string prefix) =>
        $"{prefix}-{Guid.NewGuid():N}@example.com";
}
