using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Records;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// docs/domain.md: interval_overrides(vehicle_id, component_key,
/// interval_miles?, interval_months?). An override replaces both catalog
/// dimensions, so a null column switches that side of the interval off.
/// </summary>
public sealed class IntervalOverrideConfiguration : IEntityTypeConfiguration<IntervalOverride>
{
    public void Configure(EntityTypeBuilder<IntervalOverride> builder)
    {
        builder.ToTable("interval_overrides");

        builder.HasKey(interval => new { interval.VehicleId, interval.ComponentKey });

        builder.Property(interval => interval.ComponentKey)
            .HasMaxLength(ServiceRecordComponent.KeyMaxLength)
            .IsRequired();

        builder.HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(interval => interval.VehicleId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
