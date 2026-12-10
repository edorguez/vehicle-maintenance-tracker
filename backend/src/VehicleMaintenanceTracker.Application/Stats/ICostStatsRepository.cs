namespace VehicleMaintenanceTracker.Application.Stats;

/// <summary>
/// Reads service-record spending aggregates for the signed-in account's vehicle.
/// Ownership always comes from the signed-in account.
/// </summary>
public interface ICostStatsRepository
{
    /// <summary>
    /// Returns the all-time totals, per-category sums and per-month sums for
    /// records performed in <c>[windowStart, windowEndExclusive)</c>, or null
    /// when the account has no vehicle.
    /// </summary>
    Task<CostStatsSource?> LoadAsync(
        Guid ownerId,
        DateOnly windowStart,
        DateOnly windowEndExclusive,
        CancellationToken cancellationToken);
}
