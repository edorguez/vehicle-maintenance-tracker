using System.Net;

namespace VehicleMaintenanceTracker.Api.IntegrationTests;

public sealed class OpenApiTests(ApiFactoryWithoutDatabase factory)
    : IClassFixture<ApiFactoryWithoutDatabase>
{
    [Fact]
    public async Task GetOpenApiDocument_ListsStatusEndpoint()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(
            "/openapi/v1.json", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var document = await response.Content.ReadAsStringAsync(
            TestContext.Current.CancellationToken);

        Assert.Contains("/api/v1/status", document, StringComparison.Ordinal);
    }
}
