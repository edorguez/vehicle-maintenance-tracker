namespace VehicleMaintenanceTracker.Domain.Components;

/// <summary>
/// An effective service interval: an override when present, otherwise the
/// catalog default. At least one dimension is required and a missing dimension
/// contributes nothing to the health calculation.
/// </summary>
public sealed record ServiceInterval
{
    public const int MinMiles = 500;
    public const int MaxMiles = 200_000;
    public const int MinMonths = 1;
    public const int MaxMonths = 120;

    private ServiceInterval(int? miles, int? months)
    {
        Miles = miles;
        Months = months;
    }

    public int? Miles { get; }

    public int? Months { get; }

    public static ServiceInterval Create(int? miles, int? months)
    {
        if (miles is null && months is null)
        {
            throw new ArgumentException(
                "An interval needs at least one of miles or months.",
                nameof(miles));
        }

        if (miles is < MinMiles or > MaxMiles)
        {
            throw new ArgumentOutOfRangeException(
                nameof(miles),
                miles,
                $"Miles must be between {MinMiles} and {MaxMiles}.");
        }

        if (months is < MinMonths or > MaxMonths)
        {
            throw new ArgumentOutOfRangeException(
                nameof(months),
                months,
                $"Months must be between {MinMonths} and {MaxMonths}.");
        }

        return new ServiceInterval(miles, months);
    }

    /// <summary>docs/domain.md health rule 3: never negative.</summary>
    public double MileageFraction(ServicePoint last, int currentMileage) =>
        Miles is not int miles
            ? 0
            : Math.Max(0, currentMileage - last.Mileage) / (double)miles;

    /// <summary>
    /// docs/domain.md health rule 4: the window uses calendar months, so a
    /// month-end date comes from DateOnly.AddMonths.
    /// </summary>
    public double TimeFraction(ServicePoint last, DateOnly today)
    {
        if (Months is not int months)
        {
            return 0;
        }

        var elapsedDays = Math.Max(0, today.DayNumber - last.PerformedOn.DayNumber);
        var dueOn = last.PerformedOn.AddMonths(months);
        var windowDays = dueOn.DayNumber - last.PerformedOn.DayNumber;

        return elapsedDays / (double)windowDays;
    }

    public int? DueAtMileage(ServicePoint last) =>
        Miles is int miles ? last.Mileage + miles : null;

    public DateOnly? DueOn(ServicePoint last) =>
        Months is int months ? last.PerformedOn.AddMonths(months) : null;
}
