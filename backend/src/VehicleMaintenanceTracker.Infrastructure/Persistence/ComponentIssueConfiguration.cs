using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using VehicleMaintenanceTracker.Domain.Issues;
using VehicleMaintenanceTracker.Domain.Records;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

/// <summary>
/// docs/domain.md: component_issues(id, vehicle_id, component_key, note,
/// reported_on, created_at). The open state is derived, so no flag is stored.
/// </summary>
public sealed class ComponentIssueConfiguration : IEntityTypeConfiguration<ComponentIssue>
{
    public void Configure(EntityTypeBuilder<ComponentIssue> builder)
    {
        builder.ToTable("component_issues");

        builder.HasKey(issue => issue.Id);
        builder.Property(issue => issue.Id).ValueGeneratedNever();

        builder.Property(issue => issue.ComponentKey)
            .HasMaxLength(ServiceRecordComponent.KeyMaxLength)
            .IsRequired();
        builder.Property(issue => issue.Note)
            .HasMaxLength(ComponentIssue.NoteMaxLength)
            .IsRequired();
        builder.Property(issue => issue.ReportedOn).IsRequired();
        builder.Property(issue => issue.CreatedAt).IsRequired();

        // Health reads every issue and every service entry for one vehicle.
        builder.HasIndex(issue => new { issue.VehicleId, issue.ComponentKey });

        builder.HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(issue => issue.VehicleId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
