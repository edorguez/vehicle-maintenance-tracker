using VehicleMaintenanceTracker.Domain.Components;
using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Domain.Tests.Vehicles;

public sealed class IntervalOverrideTests
{
    private static readonly Guid VehicleId = Guid.CreateVersion7();

    [Fact]
    public void Create_WithMilesAndMonths_StoresBothDimensions()
    {
        var interval = IntervalOverride.Create(VehicleId, "tires", 5_000, 6);

        Assert.Equal(VehicleId, interval.VehicleId);
        Assert.Equal("tires", interval.ComponentKey);
        Assert.Equal(5_000, interval.IntervalMiles);
        Assert.Equal(6, interval.IntervalMonths);
    }

    [Fact]
    public void Create_WithOnlyMiles_LeavesMonthsDisabled()
    {
        var interval = IntervalOverride.Create(VehicleId, "tires", 5_000, null);

        Assert.Equal(5_000, interval.IntervalMiles);
        Assert.Null(interval.IntervalMonths);
    }

    [Fact]
    public void Create_WithOnlyMonths_LeavesMilesDisabled()
    {
        // docs/domain.md: the override replaces both dimensions.
        var interval = IntervalOverride.Create(VehicleId, "tires", null, 9);

        Assert.Null(interval.IntervalMiles);
        Assert.Equal(9, interval.IntervalMonths);
    }

    [Fact]
    public void Create_WithNoDimension_IsRejected()
    {
        var error = Assert.Throws<IntervalOverrideValidationException>(
            () => IntervalOverride.Create(VehicleId, "tires", null, null));

        Assert.True(error.Errors.ContainsKey("interval"));
    }

    [Fact]
    public void Create_ForAnUntrackedComponent_IsRejected()
    {
        var error = Assert.Throws<IntervalOverrideValidationException>(
            () => IntervalOverride.Create(VehicleId, "seats", 5_000, 6));

        Assert.True(error.Errors.ContainsKey("key"));
        Assert.Contains("tracked", error.Errors["key"][0], StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Create_ForAnUnknownComponent_IsRejected()
    {
        var error = Assert.Throws<IntervalOverrideValidationException>(
            () => IntervalOverride.Create(VehicleId, "flux-capacitor", 5_000, 6));

        Assert.True(error.Errors.ContainsKey("key"));
        Assert.Contains("flux-capacitor", error.Errors["key"][0], StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(499)]
    [InlineData(200_001)]
    public void Create_WithMilesOutsideTheAllowedRange_IsRejected(int miles)
    {
        var error = Assert.Throws<IntervalOverrideValidationException>(
            () => IntervalOverride.Create(VehicleId, "tires", miles, 6));

        Assert.True(error.Errors.ContainsKey("intervalMiles"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(121)]
    public void Create_WithMonthsOutsideTheAllowedRange_IsRejected(int months)
    {
        var error = Assert.Throws<IntervalOverrideValidationException>(
            () => IntervalOverride.Create(VehicleId, "tires", 5_000, months));

        Assert.True(error.Errors.ContainsKey("intervalMonths"));
    }

    [Theory]
    [InlineData(ServiceInterval.MinMiles, ServiceInterval.MinMonths)]
    [InlineData(ServiceInterval.MaxMiles, ServiceInterval.MaxMonths)]
    public void Create_AcceptsTheBoundaries(int miles, int months)
    {
        var interval = IntervalOverride.Create(VehicleId, "tires", miles, months);

        Assert.Equal(miles, interval.IntervalMiles);
        Assert.Equal(months, interval.IntervalMonths);
    }

    [Fact]
    public void Replace_ReplacesBothDimensions()
    {
        var interval = IntervalOverride.Create(VehicleId, "tires", 5_000, 6);

        interval.Replace(8_000, null);

        Assert.Equal(8_000, interval.IntervalMiles);
        Assert.Null(interval.IntervalMonths);
        Assert.Equal("tires", interval.ComponentKey);
    }

    [Fact]
    public void Replace_WithNoDimension_IsRejectedAndLeavesTheOverride()
    {
        var interval = IntervalOverride.Create(VehicleId, "tires", 5_000, 6);

        Assert.Throws<IntervalOverrideValidationException>(() => interval.Replace(null, null));

        Assert.Equal(5_000, interval.IntervalMiles);
        Assert.Equal(6, interval.IntervalMonths);
    }
}
