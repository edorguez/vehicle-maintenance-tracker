using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Health;

namespace VehicleMaintenanceTracker.Domain.Tests.Health;

public sealed class HealthCalculatorTests
{
    private static readonly DateOnly Today = new(2026, 12, 9);

    [Theory]
    [InlineData(57_900, HealthStatus.Good, 0.21)]      // just below 0.8
    [InlineData(58_000, HealthStatus.DueSoon, 0.20)]   // at 0.8
    [InlineData(59_999, HealthStatus.DueSoon, 0.0001)] // just below 1.0
    [InlineData(60_000, HealthStatus.Overdue, 0)]      // at 1.0
    [InlineData(60_100, HealthStatus.Overdue, 0)]      // above 1.0
    public void Evaluate_UsesTheDueSoonAndOverdueBoundaries(
        int currentMileage,
        HealthStatus expectedStatus,
        double expectedLifeRemaining)
    {
        var interval = ServiceInterval.Create(10_000, null);
        var last = new ServicePoint(Today, 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage, Today);

        Assert.Equal(expectedStatus, health.Status);
        Assert.Equal(expectedLifeRemaining, health.LifeRemaining!.Value, 4);
    }

    [Fact]
    public void Evaluate_WithAMileageIntervalOnly_UsesTheMileageFraction()
    {
        var interval = ServiceInterval.Create(10_000, null);
        var last = new ServicePoint(Today, 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 55_000, Today);

        Assert.Equal(HealthStatus.Good, health.Status);
        Assert.Equal(0.5, health.LifeRemaining!.Value, 10);
    }

    [Fact]
    public void Evaluate_WithAMonthIntervalOnly_UsesTheTimeFraction()
    {
        var interval = ServiceInterval.Create(null, 12);
        var last = new ServicePoint(Today.AddYears(-1), 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 50_000, Today);

        Assert.Equal(HealthStatus.Overdue, health.Status);
        Assert.Equal(0, health.LifeRemaining!.Value, 10);
    }

    [Fact]
    public void Evaluate_WhenOnlyTheMileageThresholdIsReached_IsOverdue()
    {
        var interval = ServiceInterval.Create(10_000, 12);
        var last = new ServicePoint(Today.AddDays(-1), 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 60_000, Today);

        Assert.Equal(HealthStatus.Overdue, health.Status);
    }

    [Fact]
    public void Evaluate_WhenOnlyTheTimeThresholdIsReached_IsOverdue()
    {
        var interval = ServiceInterval.Create(60_000, 1);
        var last = new ServicePoint(new DateOnly(2026, 11, 9), 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 50_001, Today);

        Assert.Equal(HealthStatus.Overdue, health.Status);
    }

    [Fact]
    public void Evaluate_WithAMonthEndServiceDate_UsesCalendarMonths()
    {
        // docs/domain.md: January 31 plus one month is February 28.
        var interval = ServiceInterval.Create(null, 1);
        var last = new ServicePoint(new DateOnly(2026, 1, 31), 50_000);

        var health = HealthCalculator.Evaluate(
            interval, last, hasOpenIssue: false, currentMileage: 50_000, new DateOnly(2026, 2, 27));

        Assert.Equal(HealthStatus.DueSoon, health.Status);
        Assert.Equal(27d / 28d, 1 - health.LifeRemaining!.Value, 10);
    }

    [Fact]
    public void Evaluate_OnTheMonthEndDueDate_IsOverdue()
    {
        var interval = ServiceInterval.Create(null, 1);
        var last = new ServicePoint(new DateOnly(2026, 1, 31), 50_000);

        var health = HealthCalculator.Evaluate(
            interval, last, hasOpenIssue: false, currentMileage: 50_000, new DateOnly(2026, 2, 28));

        Assert.Equal(HealthStatus.Overdue, health.Status);
    }

    [Fact]
    public void Evaluate_WhenCurrentMileageIsBelowTheLastService_IgnoresTheNegativeMileage()
    {
        var interval = ServiceInterval.Create(6_000, 12);
        var last = new ServicePoint(Today.AddDays(-1), 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 40_000, Today);

        Assert.Equal(HealthStatus.Good, health.Status);
        Assert.True(health.LifeRemaining > 0.99);
    }

    [Fact]
    public void Evaluate_WhenTodayIsBeforeTheFutureServiceDate_IsNotYetDue()
    {
        var interval = ServiceInterval.Create(6_000, 6);
        var last = new ServicePoint(Today.AddDays(1), 50_000);

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: false, currentMileage: 50_000, Today);

        Assert.Equal(HealthStatus.Good, health.Status);
        Assert.Equal(1, health.LifeRemaining);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Evaluate_WithAnOpenIssue_OverridesEveryOtherInput(bool hasServicePoint)
    {
        var interval = ServiceInterval.Create(6_000, 6);
        var last = hasServicePoint ? new ServicePoint(Today.AddYears(-1), 40_000) : null;

        var health = HealthCalculator.Evaluate(interval, last, hasOpenIssue: true, currentMileage: 52_300, Today);

        Assert.Equal(HealthStatus.NeedsRepair, health.Status);
        Assert.Equal(0, health.LifeRemaining);
    }

    [Fact]
    public void Evaluate_WithoutAServicePoint_IsNoData()
    {
        var interval = ServiceInterval.Create(6_000, 6);

        var health = HealthCalculator.Evaluate(interval, last: null, hasOpenIssue: false, currentMileage: 52_300, Today);

        Assert.Equal(HealthStatus.NoData, health.Status);
        Assert.Null(health.LifeRemaining);
    }

    [Fact]
    public void Evaluate_ForAnUntrackedComponent_HasNoStatus()
    {
        var health = HealthCalculator.Evaluate(
            interval: null, last: null, hasOpenIssue: false, currentMileage: 52_300, Today);

        Assert.Null(health.Status);
        Assert.Null(health.LifeRemaining);
    }
}
