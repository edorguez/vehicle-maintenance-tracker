using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// docs/domain.md: service_record_components(service_record_id, component_key)
/// with a composite primary key, a cascade from the record, and an index on the
/// key for "records that touched this component" queries.
/// </summary>
public sealed class ServiceRecordComponentConfiguration
    : IEntityTypeConfiguration<ServiceRecordComponent>
{
    public void Configure(EntityTypeBuilder<ServiceRecordComponent> builder)
    {
        builder.ToTable("service_record_components");

        builder.HasKey(component => new
        {
            component.ServiceRecordId,
            component.ComponentKey,
        });

        builder.Property(component => component.ComponentKey)
            .HasMaxLength(ServiceRecordComponent.KeyMaxLength)
            .IsRequired();

        builder.HasIndex(component => component.ComponentKey);
    }
}
