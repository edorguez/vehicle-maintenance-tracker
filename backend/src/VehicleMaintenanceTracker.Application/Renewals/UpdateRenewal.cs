using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>docs/api.md: PUT replaces a renewal using the same validation as create.</summary>
public sealed class UpdateRenewal(
    IVehicleRepository vehicles,
    IRenewalRepository renewals,
    TimeProvider timeProvider)
{
    public async Task<RenewalWriteResult> ExecuteAsync(
        Guid ownerId,
        Guid renewalId,
        RenewalDetails details,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return RenewalWriteResult.NotFound();
        }

        var renewal = await renewals.FindForVehicleAsync(vehicle.Id, renewalId, cancellationToken);

        if (renewal is null)
        {
            return RenewalWriteResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();

        try
        {
            renewal.Update(details, now);
        }
        catch (RenewalValidationException exception)
        {
            return RenewalWriteResult.Invalid(exception.Errors);
        }

        await renewals.SaveChangesAsync(cancellationToken);

        var today = DateOnly.FromDateTime(now.UtcDateTime);

        return RenewalWriteResult.Success(RenewalViewFactory.ToView(renewal, today));
    }
}
