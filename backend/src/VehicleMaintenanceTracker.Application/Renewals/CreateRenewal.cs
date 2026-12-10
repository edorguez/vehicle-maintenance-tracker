using VehicleMaintenanceTracker.Application.Vehicles;
using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>
/// Creates a renewal under the signed-in account's vehicle. docs/domain.md keeps
/// logging an Inspection service record separate from an Inspection renewal, so
/// nothing here reads service records.
/// </summary>
public sealed class CreateRenewal(
    IVehicleRepository vehicles,
    IRenewalRepository renewals,
    TimeProvider timeProvider)
{
    public async Task<RenewalWriteResult> ExecuteAsync(
        Guid ownerId,
        RenewalDetails details,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return RenewalWriteResult.NotFound();
        }

        var now = timeProvider.GetUtcNow();

        Renewal renewal;
        try
        {
            renewal = Renewal.Create(Guid.CreateVersion7(), vehicle.Id, details, now);
        }
        catch (RenewalValidationException exception)
        {
            return RenewalWriteResult.Invalid(exception.Errors);
        }

        renewals.Add(renewal);
        await renewals.SaveChangesAsync(cancellationToken);

        var today = DateOnly.FromDateTime(now.UtcDateTime);

        return RenewalWriteResult.Success(RenewalViewFactory.ToView(renewal, today));
    }
}
