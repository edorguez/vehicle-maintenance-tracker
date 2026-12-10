using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Domain.Records;

/// <summary>
/// A logged service job. docs/domain.md keeps the record under one vehicle and
/// allows zero components; the component keys must exist in the fixed catalog.
/// </summary>
public sealed class ServiceRecord
{
    public const int TitleMaxLength = 120;
    public const int ShopMaxLength = 160;
    public const int NotesMaxLength = 2000;
    public const decimal MaxCost = 1_000_000.00m;

    // EF Core materialises the entity through this constructor.
    private ServiceRecord()
    {
    }

    public Guid Id { get; private set; }

    public Guid VehicleId { get; private set; }

    public DateOnly PerformedOn { get; private set; }

    public int Mileage { get; private set; }

    public string Title { get; private set; } = string.Empty;

    public RecordCategory Category { get; private set; }

    public decimal Cost { get; private set; }

    public string? Shop { get; private set; }

    public string? Notes { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>The join rows that docs/domain.md stores in service_record_components.</summary>
    public List<ServiceRecordComponent> Components { get; private set; } = [];

    /// <summary>
    /// The wire shape: component keys sorted ordinally, so a create response and
    /// a later list response cannot disagree about order.
    /// </summary>
    public IReadOnlyList<string> ComponentKeys =>
        Components
            .Select(component => component.ComponentKey)
            .OrderBy(key => key, StringComparer.Ordinal)
            .ToArray();

    public static ServiceRecord Create(
        Guid id,
        Guid vehicleId,
        ServiceRecordDetails details,
        DateTimeOffset now,
        DateOnly today)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var title = TrimToNull(details.Title);
        var shop = TrimToNull(details.Shop);
        var notes = TrimToNull(details.Notes);
        var firstDate = new DateOnly(1950, 1, 1);
        var latestDate = today.AddDays(1);

        DateOnly performedOn = default;
        if (details.PerformedOn is not DateOnly suppliedDate)
        {
            errors["performedOn"] = ["Date is required."];
        }
        else if (suppliedDate < firstDate || suppliedDate > latestDate)
        {
            errors["performedOn"] =
                [$"Date must be between {firstDate:yyyy-MM-dd} and {latestDate:yyyy-MM-dd}."];
        }
        else
        {
            performedOn = suppliedDate;
        }

        var mileage = 0;
        if (details.Mileage is not int suppliedMileage)
        {
            errors["mileage"] = ["Mileage is required."];
        }
        else if (suppliedMileage is < 0 or > Vehicle.MaxMileage)
        {
            errors["mileage"] = [$"Mileage must be between 0 and {Vehicle.MaxMileage}."];
        }
        else
        {
            mileage = suppliedMileage;
        }

        if (title is null)
        {
            errors["title"] = ["Title is required."];
        }
        else if (title.Length > TitleMaxLength)
        {
            errors["title"] = [$"Title must be at most {TitleMaxLength} characters."];
        }

        var category = default(RecordCategory);
        if (details.Category is not RecordCategory suppliedCategory)
        {
            errors["category"] = ["Category is required."];
        }
        else
        {
            category = suppliedCategory;
        }

        var cost = 0m;
        if (details.Cost is not decimal suppliedCost)
        {
            errors["cost"] = ["Cost is required."];
        }
        else if (suppliedCost < 0 || suppliedCost > MaxCost)
        {
            errors["cost"] = [$"Cost must be between 0 and {MaxCost:0.00}."];
        }
        else if (decimal.Round(suppliedCost, 2) != suppliedCost)
        {
            errors["cost"] = ["Cost must have at most 2 decimal places."];
        }
        else
        {
            cost = suppliedCost;
        }

        if (shop?.Length > ShopMaxLength)
        {
            errors["shop"] = [$"Shop must be at most {ShopMaxLength} characters."];
        }

        if (notes?.Length > NotesMaxLength)
        {
            errors["notes"] = [$"Notes must be at most {NotesMaxLength} characters."];
        }

        var componentKeys = NormaliseComponents(details.ComponentKeys, errors);

        if (errors.Count > 0)
        {
            throw new ServiceRecordValidationException(errors);
        }

        var record = new ServiceRecord
        {
            Id = id,
            VehicleId = vehicleId,
            PerformedOn = performedOn,
            Mileage = mileage,
            Title = title!,
            Category = category,
            Cost = cost,
            Shop = shop,
            Notes = notes,
            CreatedAt = now,
            UpdatedAt = now,
        };

        foreach (var key in componentKeys)
        {
            record.Components.Add(new ServiceRecordComponent
            {
                ServiceRecordId = id,
                ComponentKey = key,
            });
        }

        return record;
    }

    private static string? TrimToNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>
    /// docs/domain.md: component keys must exist and must not repeat. Zero
    /// components is valid, and null is treated as zero.
    /// </summary>
    private static List<string> NormaliseComponents(
        IReadOnlyList<string>? keys,
        Dictionary<string, string[]> errors)
    {
        var result = new List<string>();

        foreach (var rawKey in keys ?? [])
        {
            var key = rawKey?.Trim();

            if (string.IsNullOrEmpty(key) || !ComponentCatalog.TryGet(key, out _))
            {
                errors["componentKeys"] = [$"Unknown component key '{rawKey}'."];
                continue;
            }

            result.Add(key);
        }

        if (result.Count != result.Distinct(StringComparer.Ordinal).Count())
        {
            errors["componentKeys"] = ["Component keys must not repeat."];
        }

        return result;
    }
}
