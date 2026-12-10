using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class ServiceRecordRepository(VehicleMaintenanceTrackerDbContext context)
    : IServiceRecordRepository
{
    public async Task AddAndRaiseOdometerAsync(
        ServiceRecord record,
        Guid vehicleId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        // The insert and the odometer update commit together, so a record can
        // never exist without its reading being reflected on the vehicle.
        await using var transaction = await context.Database.BeginTransactionAsync(
            cancellationToken);

        context.ServiceRecords.Add(record);
        await context.SaveChangesAsync(cancellationToken);

        // A database-side maximum is race-safe: two creates that read the same
        // odometer cannot make the later save lower it.
        await context.Vehicles
            .Where(vehicle => vehicle.Id == vehicleId)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(
                        vehicle => vehicle.CurrentMileage,
                        vehicle => vehicle.CurrentMileage >= record.Mileage
                            ? vehicle.CurrentMileage
                            : record.Mileage)
                    .SetProperty(
                        vehicle => vehicle.UpdatedAt,
                        vehicle => vehicle.CurrentMileage >= record.Mileage
                            ? vehicle.UpdatedAt
                            : now),
                cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }

    public Task<ServiceRecord?> FindForVehicleAsync(
        Guid vehicleId,
        Guid recordId,
        CancellationToken cancellationToken) =>
        context.ServiceRecords
            .Include(record => record.Components)
            .SingleOrDefaultAsync(
                record => record.Id == recordId && record.VehicleId == vehicleId,
                cancellationToken);

    public async Task UpdateAndRaiseOdometerAsync(
        ServiceRecord record,
        Guid vehicleId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        // The record change and the odometer update commit together, so a
        // record can never exist without its reading being reflected.
        await using var transaction = await context.Database.BeginTransactionAsync(
            cancellationToken);

        await context.SaveChangesAsync(cancellationToken);

        await context.Vehicles
            .Where(vehicle => vehicle.Id == vehicleId)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(
                        vehicle => vehicle.CurrentMileage,
                        vehicle => vehicle.CurrentMileage >= record.Mileage
                            ? vehicle.CurrentMileage
                            : record.Mileage)
                    .SetProperty(
                        vehicle => vehicle.UpdatedAt,
                        vehicle => vehicle.CurrentMileage >= record.Mileage
                            ? vehicle.UpdatedAt
                            : now),
                cancellationToken);

        await transaction.CommitAsync(cancellationToken);
    }

    public Task DeleteAsync(ServiceRecord record, CancellationToken cancellationToken)
    {
        context.ServiceRecords.Remove(record);
        return context.SaveChangesAsync(cancellationToken);
    }

    public Task<int?> HighestMileageForVehicleAsync(
        Guid vehicleId,
        CancellationToken cancellationToken) =>
        context.ServiceRecords
            .Where(record => record.VehicleId == vehicleId)
            .Select(record => (int?)record.Mileage)
            .MaxAsync(cancellationToken);

    public async Task<ServiceRecordPage> ListForVehicleAsync(
        Guid vehicleId,
        ServiceRecordFilter filter,
        CancellationToken cancellationToken)
    {
        var query = context.ServiceRecords
            .AsNoTracking()
            .Where(record => record.VehicleId == vehicleId);

        if (filter.ComponentKey is { } componentKey)
        {
            query = query.Where(record =>
                record.Components.Any(component => component.ComponentKey == componentKey));
        }

        if (filter.Category is { } category)
        {
            query = query.Where(record => record.Category == category);
        }

        if (filter.From is { } from)
        {
            query = query.Where(record => record.PerformedOn >= from);
        }

        if (filter.To is { } to)
        {
            query = query.Where(record => record.PerformedOn <= to);
        }

        var total = await query.CountAsync(cancellationToken);

        // Compute in long and skip the paged query entirely once past the end,
        // so a huge page request cannot overflow into a negative offset.
        var offset = ((long)filter.Page - 1) * filter.PageSize;

        if (offset >= total)
        {
            return new ServiceRecordPage([], filter.Page, filter.PageSize, total);
        }

        var items = await query
            .OrderByDescending(record => record.PerformedOn)
            .ThenByDescending(record => record.Mileage)
            .ThenByDescending(record => record.CreatedAt)
            .ThenByDescending(record => record.Id)
            .Skip((int)offset)
            .Take(filter.PageSize)
            .Include(record => record.Components)
            .ToListAsync(cancellationToken);

        return new ServiceRecordPage(items, filter.Page, filter.PageSize, total);
    }
}
