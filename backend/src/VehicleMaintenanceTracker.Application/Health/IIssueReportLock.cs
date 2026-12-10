namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// A transaction that holds an exclusive per-component reporting lock until it
/// is committed or disposed. Disposing without committing rolls the transaction
/// back, which is what a rejected duplicate report does.
/// </summary>
public interface IIssueReportLock : IAsyncDisposable
{
    Task CommitAsync(CancellationToken cancellationToken);
}
