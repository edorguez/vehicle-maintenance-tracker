using Microsoft.EntityFrameworkCore;
using VehicleMaintenanceTracker.Application.Records;
using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public sealed class ServiceRecordRepository(VehicleMaintenanceTrackerDbContext context)
    : IServiceRecordRepository
{
    public void Add(ServiceRecord record) => context.ServiceRecords.Add(record);

    public void Remove(ServiceRecord record) => context.ServiceRecords.Remove(record);

    public Task<ServiceRecord?> FindForVehicleAsync(
        Guid vehicleId,
        Guid recordId,
        CancellationToken cancellationToken) =>
        context.ServiceRecords
            .Include(record => record.Components)
            .SingleOrDefaultAsync(
                record => record.Id == recordId && record.VehicleId == vehicleId,
                cancellationToken);

    public Task SaveChangesAsync(CancellationToken cancellationToken) =>
        context.SaveChangesAsync(cancellationToken);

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

        var items = await query
            .OrderByDescending(record => record.PerformedOn)
            .ThenByDescending(record => record.Mileage)
            .ThenByDescending(record => record.CreatedAt)
            .ThenByDescending(record => record.Id)
            .Skip((filter.Page - 1) * filter.PageSize)
            .Take(filter.PageSize)
            .Include(record => record.Components)
            .ToListAsync(cancellationToken);

        return new ServiceRecordPage(items, filter.Page, filter.PageSize, total);
    }
}
