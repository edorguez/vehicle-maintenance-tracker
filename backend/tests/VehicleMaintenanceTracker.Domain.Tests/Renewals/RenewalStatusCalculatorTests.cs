using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Domain.Tests.Renewals;

public sealed class RenewalStatusCalculatorTests
{
    private static readonly DateOnly Today = new(2026, 12, 9);

    [Theory]
    [InlineData(-365, RenewalStatus.Overdue)] // expired long ago
    [InlineData(-1, RenewalStatus.Overdue)]   // expired yesterday
    [InlineData(0, RenewalStatus.DueSoon)]    // expires today, still current
    [InlineData(1, RenewalStatus.DueSoon)]
    [InlineData(29, RenewalStatus.DueSoon)]
    [InlineData(30, RenewalStatus.DueSoon)]   // the 30-day window is inclusive
    [InlineData(31, RenewalStatus.Good)]      // one day past the window
    [InlineData(210, RenewalStatus.Good)]
    public void Evaluate_UsesTheExpiryBoundaries(int daysFromToday, RenewalStatus expected)
    {
        var expiresOn = Today.AddDays(daysFromToday);

        var status = RenewalStatusCalculator.Evaluate(expiresOn, Today);

        Assert.Equal(expected, status);
    }

    [Fact]
    public void Evaluate_IsRecalculatedForTheDayItIsCalledWith()
    {
        var expiresOn = Today.AddDays(60);

        // docs/domain.md: renewal status is calculated on read, never stored.
        Assert.Equal(RenewalStatus.Good, RenewalStatusCalculator.Evaluate(expiresOn, Today));
        Assert.Equal(
            RenewalStatus.DueSoon,
            RenewalStatusCalculator.Evaluate(expiresOn, expiresOn.AddDays(-30)));
        Assert.Equal(
            RenewalStatus.Overdue,
            RenewalStatusCalculator.Evaluate(expiresOn, expiresOn.AddDays(1)));
    }
}
