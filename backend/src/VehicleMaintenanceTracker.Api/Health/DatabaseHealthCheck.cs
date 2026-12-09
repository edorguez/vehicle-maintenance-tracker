using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Api.Health;

/// <summary>Readiness depends on PostgreSQL, unlike the liveness probe.</summary>
public sealed class DatabaseHealthCheck(VehicleMaintenanceTrackerDbContext dbContext) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await dbContext.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("Cannot connect to the database.");
        }
        catch (Exception exception)
        {
            return HealthCheckResult.Unhealthy("Cannot connect to the database.", exception);
        }
    }
}
