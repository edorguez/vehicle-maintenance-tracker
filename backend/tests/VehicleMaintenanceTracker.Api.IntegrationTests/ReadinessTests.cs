using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Testcontainers.PostgreSql;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Api.IntegrationTests;

public sealed class ReadinessTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer database = new PostgreSqlBuilder("postgres:19").Build();

    public ValueTask InitializeAsync() =>
        new(database.StartAsync(TestContext.Current.CancellationToken));

    public ValueTask DisposeAsync() => database.DisposeAsync();

    [Fact]
    public async Task GetHealthReady_ReturnsHealthyWhenDatabaseIsReachable()
    {
        using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            {
                // Program reads its connection string before test configuration applies,
                // so replace the registered options instead of overriding configuration.
                services.RemoveAll<DbContextOptions<VehicleMaintenanceTrackerDbContext>>();
                services.RemoveAll<VehicleMaintenanceTrackerDbContext>();
                services.AddDbContext<VehicleMaintenanceTrackerDbContext>(options =>
                    options.UseNpgsql(database.GetConnectionString()).UseSnakeCaseNamingConvention());
            }));
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(
            "/health/ready", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(
            "Healthy",
            await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
    }
}
