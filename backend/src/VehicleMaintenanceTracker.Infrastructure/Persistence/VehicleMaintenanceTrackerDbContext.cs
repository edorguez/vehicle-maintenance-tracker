using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Domain.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class VehicleMaintenanceTrackerDbContext(
    DbContextOptions<VehicleMaintenanceTrackerDbContext> options)
    : IdentityUserContext<ApplicationUser, Guid>(options)
{
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(VehicleMaintenanceTrackerDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
