using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace VehicleMaintenanceTracker.Api.IntegrationTests;

public sealed class StatusEndpointsTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task GetStatus_ReturnsOkAndVersion()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(
            "/api/v1/status", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var status = await response.Content.ReadFromJsonAsync<StatusResponse>(
            TestContext.Current.CancellationToken);

        Assert.NotNull(status);
        Assert.Equal("ok", status.Status);
        Assert.False(string.IsNullOrWhiteSpace(status.Version));
    }

    private sealed record StatusResponse(string Status, string Version);
}
