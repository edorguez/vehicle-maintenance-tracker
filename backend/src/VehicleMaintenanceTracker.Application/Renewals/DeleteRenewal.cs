using VehicleMaintenanceTracker.Application.Vehicles;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>
/// Deletes one renewal of the signed-in account's vehicle. Another account's id
/// is indistinguishable from a missing one and returns false.
/// </summary>
public sealed class DeleteRenewal(
    IVehicleRepository vehicles,
    IRenewalRepository renewals)
{
    public async Task<bool> ExecuteAsync(
        Guid ownerId,
        Guid renewalId,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return false;
        }

        var renewal = await renewals.FindForVehicleAsync(vehicle.Id, renewalId, cancellationToken);

        if (renewal is null)
        {
            return false;
        }

        renewals.Remove(renewal);
        await renewals.SaveChangesAsync(cancellationToken);

        return true;
    }
}
