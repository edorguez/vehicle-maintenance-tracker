using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace VehicleMaintenanceTracker.Api.IntegrationTests;

/// <summary>
/// Hosts the API without a database. Endpoint tests that need data use
/// Testcontainers and let the startup migration run; tests using this factory
/// only exercise routes that never reach PostgreSQL.
/// </summary>
public sealed class ApiFactoryWithoutDatabase : WebApplicationFactory<Program>
{
    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.ConfigureAppConfiguration((_, configuration) =>
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:MigrateOnStartup"] = "false",
            }));
}
