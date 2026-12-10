using VehicleMaintenanceTracker.Application.Vehicles;

namespace VehicleMaintenanceTracker.Application.Renewals;

/// <summary>
/// Lists the signed-in account's renewals with their calculated status; no
/// vehicle means 404 for the endpoint.
/// </summary>
public sealed class GetRenewals(
    IVehicleRepository vehicles,
    IRenewalRepository renewals,
    TimeProvider timeProvider)
{
    public async Task<IReadOnlyList<RenewalView>?> ExecuteAsync(
        Guid ownerId,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.FindForOwnerAsync(ownerId, cancellationToken);

        if (vehicle is null)
        {
            return null;
        }

        var today = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var rows = await renewals.ListForVehicleAsync(vehicle.Id, cancellationToken);

        return rows.Select(renewal => RenewalViewFactory.ToView(renewal, today)).ToArray();
    }
}
