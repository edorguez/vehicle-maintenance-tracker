using Microsoft.EntityFrameworkCore;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class VehicleMaintenanceTrackerDbContext(
    DbContextOptions<VehicleMaintenanceTrackerDbContext> options)
    : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(VehicleMaintenanceTrackerDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
