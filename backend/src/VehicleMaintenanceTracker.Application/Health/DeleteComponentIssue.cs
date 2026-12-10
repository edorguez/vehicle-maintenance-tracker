namespace VehicleMaintenanceTracker.Application.Health;

/// <summary>
/// Deletes one issue under the signed-in account's vehicle. The derived
/// open/resolved state needs no extra write: removing the issue reopens the
/// component's health calculation for whatever the records currently say.
/// </summary>
public sealed class DeleteComponentIssue(IVehicleHealthRepository repository)
{
    public async Task<bool> ExecuteAsync(
        Guid ownerId,
        Guid issueId,
        CancellationToken cancellationToken)
    {
        var issue = await repository.FindIssueForOwnerAsync(ownerId, issueId, cancellationToken);

        if (issue is null)
        {
            return false;
        }

        repository.Remove(issue);
        await repository.SaveChangesAsync(cancellationToken);
        return true;
    }
}
