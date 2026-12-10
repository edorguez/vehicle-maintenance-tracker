using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> builder)
    {
        builder.ToTable("vehicles");

        builder.HasKey(vehicle => vehicle.Id);
        builder.Property(vehicle => vehicle.Id).ValueGeneratedNever();

        builder.Property(vehicle => vehicle.Make)
            .HasMaxLength(Vehicle.MakeMaxLength)
            .IsRequired();
        builder.Property(vehicle => vehicle.Model)
            .HasMaxLength(Vehicle.ModelMaxLength)
            .IsRequired();
        builder.Property(vehicle => vehicle.Nickname)
            .HasMaxLength(Vehicle.NicknameMaxLength);
        builder.Property(vehicle => vehicle.Plate)
            .HasMaxLength(Vehicle.PlateMaxLength);
        builder.Property(vehicle => vehicle.Vin)
            .HasMaxLength(Vehicle.VinLength);
        builder.Property(vehicle => vehicle.Notes)
            .HasMaxLength(Vehicle.NotesMaxLength);
        builder.Property(vehicle => vehicle.CreatedAt).IsRequired();
        builder.Property(vehicle => vehicle.UpdatedAt).IsRequired();

        // docs/domain.md: one vehicle per account, enforced by a unique index.
        builder.HasIndex(vehicle => vehicle.OwnerId).IsUnique();

        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Vehicle>(vehicle => vehicle.OwnerId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
