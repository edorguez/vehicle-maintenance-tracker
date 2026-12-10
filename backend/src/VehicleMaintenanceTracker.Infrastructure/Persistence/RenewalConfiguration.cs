using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Renewals;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// docs/domain.md: renewals(id, vehicle_id, type, provider, expires_on, cost,
/// notes, created_at, updated_at) with an index on (vehicle_id, expires_on).
/// No status column exists: it is calculated when the row is read.
/// </summary>
public sealed class RenewalConfiguration : IEntityTypeConfiguration<Renewal>
{
    public void Configure(EntityTypeBuilder<Renewal> builder)
    {
        builder.ToTable("renewals");

        builder.HasKey(renewal => renewal.Id);
        builder.Property(renewal => renewal.Id).ValueGeneratedNever();

        // docs/api.md sends renewal types as case-sensitive strings.
        builder.Property(renewal => renewal.Type)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(renewal => renewal.Provider)
            .HasMaxLength(Renewal.ProviderMaxLength);
        builder.Property(renewal => renewal.ExpiresOn).IsRequired();
        builder.Property(renewal => renewal.Cost).HasPrecision(10, 2);
        builder.Property(renewal => renewal.Notes)
            .HasMaxLength(Renewal.NotesMaxLength);
        builder.Property(renewal => renewal.CreatedAt).IsRequired();
        builder.Property(renewal => renewal.UpdatedAt).IsRequired();

        // The list is soonest expiry first, and attention reads one vehicle's rows.
        builder.HasIndex(renewal => new { renewal.VehicleId, renewal.ExpiresOn });

        builder.HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(renewal => renewal.VehicleId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
