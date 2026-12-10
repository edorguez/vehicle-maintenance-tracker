namespace VehicleMaintenanceTracker.Domain.Renewals;

/// <summary>
/// docs/domain.md: expired (expires_on before today) is Overdue; today through
/// 30 days inclusive is DueSoon; anything later is Good. Time is passed in, so
/// the same inputs always produce the same status.
/// </summary>
public static class RenewalStatusCalculator
{
    /// <summary>The DueSoon window is inclusive: an expiry 30 days out is still DueSoon.</summary>
    public const int DueSoonDays = 30;

    public static RenewalStatus Evaluate(DateOnly expiresOn, DateOnly today)
    {
        if (expiresOn < today)
        {
            return RenewalStatus.Overdue;
        }

        return expiresOn.DayNumber - today.DayNumber <= DueSoonDays
            ? RenewalStatus.DueSoon
            : RenewalStatus.Good;
    }
}
