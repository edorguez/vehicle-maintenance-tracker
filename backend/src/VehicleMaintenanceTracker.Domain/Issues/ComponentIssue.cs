using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Domain.Issues;

/// <summary>
/// A reported problem on one tracked component. docs/domain.md derives the open
/// state instead of storing a flag: an issue is open while no service record for
/// the component was performed on or after <see cref="ReportedOn"/> and created
/// after <see cref="CreatedAt"/>.
/// </summary>
public sealed class ComponentIssue
{
    public const int NoteMaxLength = 1000;

    // EF Core materialises the entity through this constructor.
    private ComponentIssue()
    {
    }

    public Guid Id { get; private set; }

    public Guid VehicleId { get; private set; }

    public string ComponentKey { get; private set; } = string.Empty;

    public string Note { get; private set; } = string.Empty;

    /// <summary>The UTC server day the user reported the problem, never client supplied.</summary>
    public DateOnly ReportedOn { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public static ComponentIssue Create(
        Guid id,
        Guid vehicleId,
        string? componentKey,
        string? note,
        DateOnly today,
        DateTimeOffset now)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var key = componentKey?.Trim();
        var trimmedNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();

        if (string.IsNullOrEmpty(key) || !ComponentCatalog.TryGet(key, out var component))
        {
            errors["key"] = [$"Unknown component key '{componentKey}'."];
        }
        else if (component.Group == ComponentGroup.Untracked)
        {
            errors["key"] = ["Only tracked components can have issues."];
        }

        if (trimmedNote is null)
        {
            errors["note"] = ["Note is required."];
        }
        else if (trimmedNote.Length > NoteMaxLength)
        {
            errors["note"] = [$"Note must be at most {NoteMaxLength} characters."];
        }

        if (errors.Count > 0)
        {
            throw new ComponentIssueValidationException(errors);
        }

        return new ComponentIssue
        {
            Id = id,
            VehicleId = vehicleId,
            ComponentKey = key!,
            Note = trimmedNote!,
            ReportedOn = today,
            CreatedAt = now,
        };
    }

    /// <summary>
    /// docs/domain.md: a service record resolves the issue when it was performed
    /// on or after the reported day and was created strictly after the issue.
    /// Editing an older record cannot resolve it because its creation instant
    /// never changes.
    /// </summary>
    public bool IsResolvedBy(DateOnly performedOn, DateTimeOffset recordCreatedAt) =>
        performedOn >= ReportedOn && recordCreatedAt > CreatedAt;
}
