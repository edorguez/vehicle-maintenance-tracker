using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Domain.Vehicles;

/// <summary>
/// A custom service interval for one tracked component of one vehicle
/// (docs/domain.md: interval_overrides). The override replaces both catalog
/// dimensions: a null dimension switches that side of the interval off.
/// </summary>
public sealed class IntervalOverride
{
    // EF Core materialises the entity through this constructor.
    private IntervalOverride()
    {
    }

    public Guid VehicleId { get; private set; }

    public string ComponentKey { get; private set; } = string.Empty;

    public int? IntervalMiles { get; private set; }

    public int? IntervalMonths { get; private set; }

    /// <summary>
    /// docs/domain.md: only tracked components can be overridden, and at least
    /// one of miles (500-200,000) or months (1-120) is required.
    /// </summary>
    public static IntervalOverride Create(
        Guid vehicleId,
        string? componentKey,
        int? miles,
        int? months)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var key = ValidateKey(componentKey, errors);

        ValidateDimensions(miles, months, errors);

        if (errors.Count > 0)
        {
            throw new IntervalOverrideValidationException(errors);
        }

        return new IntervalOverride
        {
            VehicleId = vehicleId,
            ComponentKey = key!,
            IntervalMiles = miles,
            IntervalMonths = months,
        };
    }

    /// <summary>
    /// docs/domain.md: only tracked catalog keys can carry an interval. Resetting
    /// an interval has no dimensions to validate, so it checks just the key.
    /// </summary>
    public static string EnsureTrackedKey(string? componentKey)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var key = ValidateKey(componentKey, errors);

        if (errors.Count > 0)
        {
            throw new IntervalOverrideValidationException(errors);
        }

        return key!;
    }

    /// <summary>Replaces both dimensions of an existing override.</summary>
    public void Replace(int? miles, int? months)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);

        ValidateDimensions(miles, months, errors);

        if (errors.Count > 0)
        {
            throw new IntervalOverrideValidationException(errors);
        }

        IntervalMiles = miles;
        IntervalMonths = months;
    }

    private static void ValidateDimensions(
        int? miles,
        int? months,
        Dictionary<string, string[]> errors)
    {
        if (miles is null && months is null)
        {
            errors["interval"] = ["Set miles, months, or both."];
            return;
        }

        if (miles is < ServiceInterval.MinMiles or > ServiceInterval.MaxMiles)
        {
            errors["intervalMiles"] =
            [
                $"Miles must be between {ServiceInterval.MinMiles} and {ServiceInterval.MaxMiles}.",
            ];
        }

        if (months is < ServiceInterval.MinMonths or > ServiceInterval.MaxMonths)
        {
            errors["intervalMonths"] =
            [
                $"Months must be between {ServiceInterval.MinMonths} and {ServiceInterval.MaxMonths}.",
            ];
        }
    }

    /// <summary>Returns the trimmed key, or records why the catalog rejects it.</summary>
    private static string? ValidateKey(
        string? componentKey,
        Dictionary<string, string[]> errors)
    {
        var key = componentKey?.Trim();

        if (string.IsNullOrEmpty(key) || !ComponentCatalog.TryGet(key, out var component))
        {
            errors["key"] = [$"Unknown component key '{componentKey}'."];
            return null;
        }

        if (component.Group == ComponentGroup.Untracked)
        {
            errors["key"] = ["Only tracked components can have an interval."];
            return null;
        }

        return key;
    }
}
