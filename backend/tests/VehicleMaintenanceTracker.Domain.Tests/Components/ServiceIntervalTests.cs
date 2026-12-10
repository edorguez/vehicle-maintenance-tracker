using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Domain.Tests.Components;

public sealed class ServiceIntervalTests
{
    [Fact]
    public void Create_WithNeitherDimension_IsRejected()
    {
        // docs/domain.md: an interval override needs at least one dimension.
        Assert.Throws<ArgumentException>(() => ServiceInterval.Create(null, null));
    }

    [Theory]
    [InlineData(499)]
    [InlineData(200_001)]
    [InlineData(int.MaxValue)]
    public void Create_WithMilesOutsideTheAllowedRange_IsRejected(int miles)
    {
        Assert.Throws<ArgumentOutOfRangeException>(
            () => ServiceInterval.Create(miles, null));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(121)]
    public void Create_WithMonthsOutsideTheAllowedRange_IsRejected(int months)
    {
        Assert.Throws<ArgumentOutOfRangeException>(
            () => ServiceInterval.Create(null, months));
    }

    [Theory]
    [InlineData(500, 1)]
    [InlineData(200_000, 120)]
    [InlineData(null, 6)]
    [InlineData(6_000, null)]
    public void Create_AcceptsTheAllowedBoundaries(int? miles, int? months)
    {
        var interval = ServiceInterval.Create(miles, months);

        Assert.Equal(miles, interval.Miles);
        Assert.Equal(months, interval.Months);
    }

    [Fact]
    public void MileageFraction_WithoutAMileageDimension_IsZero()
    {
        var interval = ServiceInterval.Create(null, 12);

        var fraction = interval.MileageFraction(new ServicePoint(new DateOnly(2026, 1, 1), 50_000), 60_000);

        Assert.Equal(0, fraction);
    }

    [Fact]
    public void TimeFraction_WithoutAMonthDimension_IsZero()
    {
        var interval = ServiceInterval.Create(6_000, null);

        var fraction = interval.TimeFraction(
            new ServicePoint(new DateOnly(2025, 1, 1), 50_000),
            new DateOnly(2026, 1, 1));

        Assert.Equal(0, fraction);
    }

    [Fact]
    public void MileageFraction_WhenCurrentMileageIsBelowTheLastService_IsZero()
    {
        var interval = ServiceInterval.Create(6_000, null);

        var fraction = interval.MileageFraction(new ServicePoint(new DateOnly(2026, 1, 1), 50_000), 40_000);

        Assert.Equal(0, fraction);
    }

    [Fact]
    public void TimeFraction_WhenTodayIsBeforeTheLastService_IsZero()
    {
        // docs/domain.md: a future-dated record is allowed up to UTC today + 1 day.
        var interval = ServiceInterval.Create(null, 6);

        var fraction = interval.TimeFraction(
            new ServicePoint(new DateOnly(2026, 1, 2), 50_000),
            new DateOnly(2026, 1, 1));

        Assert.Equal(0, fraction);
    }

    [Fact]
    public void DueValues_UseTheDocumentedDimensions()
    {
        var interval = ServiceInterval.Create(6_000, 6);
        var last = new ServicePoint(new DateOnly(2026, 1, 31), 50_000);

        Assert.Equal(56_000, interval.DueAtMileage(last));
        Assert.Equal(new DateOnly(2026, 7, 31), interval.DueOn(last));
    }

    [Fact]
    public void DueValues_AreNullForAMissingDimension()
    {
        var interval = ServiceInterval.Create(null, 6);
        var last = new ServicePoint(new DateOnly(2026, 1, 31), 50_000);

        Assert.Null(interval.DueAtMileage(last));
        Assert.Equal(new DateOnly(2026, 7, 31), interval.DueOn(last));
    }
}
