using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Records;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class ServiceRecordConfiguration : IEntityTypeConfiguration<ServiceRecord>
{
    public void Configure(EntityTypeBuilder<ServiceRecord> builder)
    {
        builder.ToTable("service_records");

        builder.HasKey(record => record.Id);
        builder.Property(record => record.Id).ValueGeneratedNever();

        builder.Property(record => record.PerformedOn).IsRequired();
        builder.Property(record => record.Mileage).IsRequired();
        builder.Property(record => record.Title)
            .HasMaxLength(ServiceRecord.TitleMaxLength)
            .IsRequired();

        // docs/api.md sends categories as case-sensitive strings.
        builder.Property(record => record.Category)
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(record => record.Cost).HasPrecision(10, 2).IsRequired();
        builder.Property(record => record.Shop).HasMaxLength(ServiceRecord.ShopMaxLength);
        builder.Property(record => record.Notes).HasMaxLength(ServiceRecord.NotesMaxLength);
        builder.Property(record => record.CreatedAt).IsRequired();
        builder.Property(record => record.UpdatedAt).IsRequired();

        // The wire list is derived from the join rows.
        builder.Ignore(record => record.ComponentKeys);

        // docs/domain.md: newest service point by performed_on, then mileage,
        // then created_at, then id.
        builder.HasIndex(record => new
        {
            record.VehicleId,
            record.PerformedOn,
            record.Mileage,
            record.CreatedAt,
            record.Id,
        }).IsDescending(false, true, true, true, true);

        builder.HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(record => record.VehicleId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(record => record.Components)
            .WithOne()
            .HasForeignKey(component => component.ServiceRecordId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
