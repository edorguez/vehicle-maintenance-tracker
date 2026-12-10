using System.Globalization;

namespace VehicleMaintenanceTracker.Domain.Vehicles;

/// <summary>
/// Raw vehicle details supplied by the user. Optional fields accept null or an
/// omitted value; the aggregate trims them and stores blanks as null.
/// </summary>
public sealed record VehicleDetails(
    string? Make,
    string? Model,
    int? Year,
    string? Nickname,
    string? Plate,
    string? Vin,
    string? Notes);

/// <summary>
/// The owner's car. One account has at most one vehicle, and the owner id is
/// always taken from the signed-in account, never from a request body.
/// </summary>
public sealed class Vehicle
{
    public const int FirstYear = 1950;
    public const int MaxMileage = 2_000_000;
    public const int MakeMaxLength = 80;
    public const int ModelMaxLength = 80;
    public const int NicknameMaxLength = 80;
    public const int PlateMaxLength = 20;
    public const int VinLength = 17;
    public const int NotesMaxLength = 2000;

    // EF Core materialises the entity through this constructor.
    private Vehicle()
    {
    }

    public Guid Id { get; private set; }

    public Guid OwnerId { get; private set; }

    public string Make { get; private set; } = string.Empty;

    public string Model { get; private set; } = string.Empty;

    public int Year { get; private set; }

    public string? Nickname { get; private set; }

    public string? Plate { get; private set; }

    public string? Vin { get; private set; }

    public int CurrentMileage { get; private set; }

    public string? Notes { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>docs/domain.md: a vehicle year runs from 1950 through UTC next year.</summary>
    public static int MaxYear(DateOnly today) => today.Year + 1;

    public static Vehicle Create(
        Guid id,
        Guid ownerId,
        VehicleDetails details,
        int currentMileage,
        DateTimeOffset now,
        DateOnly today)
    {
        var (values, errors) = Normalise(details, today);

        if (currentMileage is < 0 or > MaxMileage)
        {
            errors["currentMileage"] = [$"Mileage must be between 0 and {MaxMileage}."];
        }

        if (values is null || errors.Count > 0)
        {
            throw new VehicleValidationException(errors);
        }

        return new Vehicle
        {
            Id = id,
            OwnerId = ownerId,
            Make = values.Make,
            Model = values.Model,
            Year = values.Year,
            Nickname = values.Nickname,
            Plate = values.Plate,
            Vin = values.Vin,
            CurrentMileage = currentMileage,
            Notes = values.Notes,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    /// <summary>
    /// docs/api.md: updating details never changes the odometer. Only onboarding,
    /// an odometer update or a service record with higher mileage does.
    /// </summary>
    public void UpdateDetails(VehicleDetails details, DateTimeOffset now, DateOnly today)
    {
        var (values, errors) = Normalise(details, today);

        if (values is null || errors.Count > 0)
        {
            throw new VehicleValidationException(errors);
        }

        Make = values.Make;
        Model = values.Model;
        Year = values.Year;
        Nickname = values.Nickname;
        Plate = values.Plate;
        Vin = values.Vin;
        Notes = values.Notes;
        UpdatedAt = now;
    }

    /// <summary>
    /// docs/domain.md: a manual correction replaces the reading and may lower it,
    /// but never below the highest mileage already on a service record.
    /// </summary>
    public void UpdateMileage(int mileage, int? highestRecordMileage, DateTimeOffset now)
    {
        if (mileage is < 0 or > MaxMileage)
        {
            throw new VehicleValidationException(new Dictionary<string, string[]>
            {
                ["mileage"] = [$"Mileage must be between 0 and {MaxMileage}."],
            });
        }

        if (highestRecordMileage is int floor && mileage < floor)
        {
            throw new VehicleValidationException(new Dictionary<string, string[]>
            {
                ["mileage"] =
                [
                    "Mileage cannot be lower than the highest service record mileage "
                    + $"({floor.ToString("N0", CultureInfo.InvariantCulture)}).",
                ],
            });
        }

        CurrentMileage = mileage;
        UpdatedAt = now;
    }

    private static (Normalised? Values, Dictionary<string, string[]> Errors) Normalise(
        VehicleDetails details,
        DateOnly today)
    {
        var make = TrimToNull(details.Make);
        var model = TrimToNull(details.Model);
        var nickname = TrimToNull(details.Nickname);
        var plate = TrimToNull(details.Plate);
        var vin = TrimToNull(details.Vin)?.ToUpperInvariant();
        var notes = TrimToNull(details.Notes);
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);

        if (make is null)
        {
            errors["make"] = ["Make is required."];
        }
        else if (make.Length > MakeMaxLength)
        {
            errors["make"] = [$"Make must be at most {MakeMaxLength} characters."];
        }

        if (model is null)
        {
            errors["model"] = ["Model is required."];
        }
        else if (model.Length > ModelMaxLength)
        {
            errors["model"] = [$"Model must be at most {ModelMaxLength} characters."];
        }

        if (details.Year is not int year)
        {
            errors["year"] = ["Year is required."];
        }
        else if (year < FirstYear || year > MaxYear(today))
        {
            errors["year"] = [$"Year must be between {FirstYear} and {MaxYear(today)}."];
        }

        if (nickname?.Length > NicknameMaxLength)
        {
            errors["nickname"] = [$"Nickname must be at most {NicknameMaxLength} characters."];
        }

        if (plate?.Length > PlateMaxLength)
        {
            errors["plate"] = [$"Plate must be at most {PlateMaxLength} characters."];
        }

        if (vin is not null && !IsValidVin(vin))
        {
            errors["vin"] = [$"VIN must be {VinLength} characters and cannot contain I, O or Q."];
        }

        if (notes?.Length > NotesMaxLength)
        {
            errors["notes"] = [$"Notes must be at most {NotesMaxLength} characters."];
        }

        return errors.Count > 0
            ? (null, errors)
            : (new Normalised(make!, model!, details.Year!.Value, nickname, plate, vin, notes), errors);
    }

    private static string? TrimToNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static bool IsValidVin(string vin) =>
        vin.Length == VinLength &&
        vin.All(character =>
            char.IsAsciiDigit(character) ||
            (char.IsAsciiLetterUpper(character) && character is not ('I' or 'O' or 'Q')));

    private sealed record Normalised(
        string Make,
        string Model,
        int Year,
        string? Nickname,
        string? Plate,
        string? Vin,
        string? Notes);
}
