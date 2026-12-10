using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace VehicleMaintenanceTracker.Infrastructure.Identity;

public sealed class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> builder)
    {
        // docs/domain.md: the account adds display_name (1-80 characters).
        builder.Property(user => user.DisplayName).HasMaxLength(80).IsRequired();
    }
}
