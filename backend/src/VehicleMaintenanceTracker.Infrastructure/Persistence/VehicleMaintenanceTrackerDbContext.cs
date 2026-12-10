using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Domain.Issues;
using VehicleMaintenanceTracker.Domain.Records;
using VehicleMaintenanceTracker.Domain.Renewals;
using VehicleMaintenanceTracker.Domain.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class VehicleMaintenanceTrackerDbContext(
    DbContextOptions<VehicleMaintenanceTrackerDbContext> options)
    : IdentityUserContext<ApplicationUser, Guid>(options)
{
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();

    public DbSet<ServiceRecord> ServiceRecords => Set<ServiceRecord>();

    public DbSet<ComponentIssue> ComponentIssues => Set<ComponentIssue>();

    public DbSet<IntervalOverride> IntervalOverrides => Set<IntervalOverride>();

    public DbSet<Renewal> Renewals => Set<Renewal>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(VehicleMaintenanceTrackerDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
