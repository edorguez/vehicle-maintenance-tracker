using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;

namespace VehicleMaintenanceTracker.Api.IntegrationTests;

public sealed class ErrorHandlingTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task UnhandledException_ReturnsProblemDetailsWithoutInternalDetails()
    {
        using var client = factory
            .WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
                services.AddSingleton<IStartupFilter, ThrowingTerminalStartupFilter>()))
            .CreateClient();

        using var response = await client.GetAsync(
            "/boom", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var body = await response.Content.ReadAsStringAsync(
            TestContext.Current.CancellationToken);

        // docs/api.md: "No stack traces or internal exception details are returned."
        Assert.DoesNotContain("Test exception", body, StringComparison.Ordinal);
        Assert.DoesNotContain(nameof(InvalidOperationException), body, StringComparison.Ordinal);
        Assert.DoesNotContain(nameof(ThrowingTerminalStartupFilter), body, StringComparison.Ordinal);

        var problem = JsonSerializer.Deserialize<ProblemDetails>(body);

        Assert.NotNull(problem);
        Assert.Equal(StatusCodes.Status500InternalServerError, problem.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Title));
    }
}

/// <summary>
/// Appends a terminal middleware after the app's own pipeline, so a request that
/// matches no endpoint reaches it and throws. This exercises the shared exception
/// handling without adding a throwaway endpoint to the product code.
/// </summary>
internal sealed class ThrowingTerminalStartupFilter : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) =>
        app =>
        {
            next(app);
            app.Run(_ => throw new InvalidOperationException("Test exception."));
        };
}
