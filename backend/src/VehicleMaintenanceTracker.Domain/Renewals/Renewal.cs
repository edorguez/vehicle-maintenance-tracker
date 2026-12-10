namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>
/// An insurance, registration, inspection, warranty or other expiry date kept
/// for one vehicle. docs/domain.md stores no status: it is derived from
/// <see cref="ExpiresOn"/> when the renewal is read.
/// </summary>
public sealed class Renewal
{
    public const int ProviderMaxLength = 160;
    public const int NotesMaxLength = 2000;
    public const decimal MaxCost = 1_000_000.00m;

    /// <summary>docs/domain.md: expires_on is 1950 or later.</summary>
    public static readonly DateOnly FirstExpiry = new(1950, 1, 1);

    // EF Core materialises the entity through this constructor.
    private Renewal()
    {
    }

    public Guid Id { get; private set; }

    public Guid VehicleId { get; private set; }

    public RenewalType Type { get; private set; }

    public string? Provider { get; private set; }

    public DateOnly ExpiresOn { get; private set; }

    public decimal? Cost { get; private set; }

    public string? Notes { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Renewal Create(
        Guid id,
        Guid vehicleId,
        RenewalDetails details,
        DateTimeOffset now)
    {
        var (values, errors) = Normalise(details);

        if (values is null || errors.Count > 0)
        {
            throw new RenewalValidationException(errors);
        }

        return new Renewal
        {
            Id = id,
            VehicleId = vehicleId,
            Type = values.Type,
            Provider = values.Provider,
            ExpiresOn = values.ExpiresOn,
            Cost = values.Cost,
            Notes = values.Notes,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    /// <summary>
    /// docs/api.md: PUT replaces the renewal using the same validation as create.
    /// The id, vehicle and creation instant stay unchanged.
    /// </summary>
    public void Update(RenewalDetails details, DateTimeOffset now)
    {
        var (values, errors) = Normalise(details);

        if (values is null || errors.Count > 0)
        {
            throw new RenewalValidationException(errors);
        }

        Type = values.Type;
        Provider = values.Provider;
        ExpiresOn = values.ExpiresOn;
        Cost = values.Cost;
        Notes = values.Notes;
        UpdatedAt = now;
    }

    private static (Normalised? Values, Dictionary<string, string[]> Errors) Normalise(
        RenewalDetails details)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var provider = TrimToNull(details.Provider);
        var notes = TrimToNull(details.Notes);

        RenewalType type = default;
        if (details.Type is not RenewalType suppliedType)
        {
            errors["type"] = ["Type is required."];
        }
        else
        {
            type = suppliedType;
        }

        DateOnly expiresOn = default;
        if (details.ExpiresOn is not DateOnly suppliedExpiry)
        {
            errors["expiresOn"] = ["Expiry date is required."];
        }
        else if (suppliedExpiry < FirstExpiry)
        {
            errors["expiresOn"] = [$"Expiry date must be on or after {FirstExpiry:yyyy-MM-dd}."];
        }
        else
        {
            expiresOn = suppliedExpiry;
        }

        if (provider?.Length > ProviderMaxLength)
        {
            errors["provider"] = [$"Provider must be at most {ProviderMaxLength} characters."];
        }

        if (notes?.Length > NotesMaxLength)
        {
            errors["notes"] = [$"Notes must be at most {NotesMaxLength} characters."];
        }

        var cost = NormaliseCost(details.Cost, errors);

        return errors.Count > 0
            ? (null, errors)
            : (new Normalised(type, provider, expiresOn, cost, notes), errors);
    }

    /// <summary>docs/domain.md: the optional cost follows the same money rule as a record.</summary>
    private static decimal? NormaliseCost(
        decimal? suppliedCost,
        Dictionary<string, string[]> errors)
    {
        if (suppliedCost is not decimal cost)
        {
            return null;
        }

        if (cost < 0 || cost > MaxCost)
        {
            errors["cost"] = [$"Cost must be between 0 and {MaxCost:0.00}."];
            return null;
        }

        if (decimal.Round(cost, 2) != cost)
        {
            errors["cost"] = ["Cost must have at most 2 decimal places."];
            return null;
        }

        return cost;
    }

    private static string? TrimToNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private sealed record Normalised(
        RenewalType Type,
        string? Provider,
        DateOnly ExpiresOn,
        decimal? Cost,
        string? Notes);
}
