using Microsoft.EntityFrameworkCore;
using Npgsql;
using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class VehicleRepository(VehicleMaintenanceTrackerDbContext context) : IVehicleRepository
{
    public Task<Vehicle?> FindForOwnerAsync(Guid ownerId, CancellationToken cancellationToken) =>
        context.Vehicles.SingleOrDefaultAsync(
            vehicle => vehicle.OwnerId == ownerId, cancellationToken);

    public Task<bool> ExistsForOwnerAsync(Guid ownerId, CancellationToken cancellationToken) =>
        context.Vehicles.AnyAsync(vehicle => vehicle.OwnerId == ownerId, cancellationToken);

    public async Task<bool> TryAddAsync(Vehicle vehicle, CancellationToken cancellationToken)
    {
        context.Vehicles.Add(vehicle);

        try
        {
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            // The unique owner index is the race-safe guard against a second vehicle.
            return false;
        }
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        context.SaveChangesAsync(cancellationToken);

    private static bool IsUniqueViolation(DbUpdateException exception) =>
        exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
        };
}
