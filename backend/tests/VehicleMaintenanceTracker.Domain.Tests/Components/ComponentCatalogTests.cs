using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Domain.Tests.Components;

public sealed class ComponentCatalogTests
{
    [Fact]
    public void All_ContainsTheSixteenDocumentedComponentsInOrder()
    {
        // docs/domain.md: the catalog is fixed and is not stored in the database.
        var keys = ComponentCatalog.All.Select(component => component.Key).ToArray();

        Assert.Equal(
            [
                "engine",
                "battery",
                "brakes",
                "tires",
                "suspension",
                "steering",
                "transmission",
                "exhaust",
                "engine-oil",
                "coolant",
                "brake-fluid",
                "transmission-fluid",
                "washer-fluid",
                "seats",
                "radio",
                "body",
            ],
            keys);
    }

    [Fact]
    public void Tracked_ContainsThirteenComponentsAndUntrackedContainsThree()
    {
        Assert.Equal(13, ComponentCatalog.Tracked.Count);
        Assert.Equal(3, ComponentCatalog.Untracked.Count);
        Assert.Equal(16, ComponentCatalog.All.Count);

        Assert.All(ComponentCatalog.Tracked, component =>
            Assert.NotEqual(ComponentGroup.Untracked, component.Group));
        Assert.All(ComponentCatalog.Untracked, component =>
            Assert.Equal(ComponentGroup.Untracked, component.Group));
    }

    [Theory]
    [InlineData("engine", "Engine (tune-up)", ComponentGroup.Part, 30_000, 36)]
    [InlineData("battery", "Battery", ComponentGroup.Part, null, 48)]
    [InlineData("brakes", "Brakes", ComponentGroup.Part, 30_000, 36)]
    [InlineData("tires", "Tires and wheels", ComponentGroup.Part, 6_000, 6)]
    [InlineData("suspension", "Suspension", ComponentGroup.Part, 30_000, 24)]
    [InlineData("steering", "Steering and alignment", ComponentGroup.Part, 12_000, 12)]
    [InlineData("transmission", "Transmission", ComponentGroup.Part, 60_000, 60)]
    [InlineData("exhaust", "Exhaust", ComponentGroup.Part, 30_000, 24)]
    [InlineData("engine-oil", "Engine oil", ComponentGroup.Fluid, 5_000, 6)]
    [InlineData("coolant", "Coolant", ComponentGroup.Fluid, 60_000, 60)]
    [InlineData("brake-fluid", "Brake fluid", ComponentGroup.Fluid, 30_000, 36)]
    [InlineData("transmission-fluid", "Transmission fluid", ComponentGroup.Fluid, 60_000, 48)]
    [InlineData("washer-fluid", "Washer fluid", ComponentGroup.Fluid, null, 3)]
    [InlineData("seats", "Seats", ComponentGroup.Untracked, null, null)]
    [InlineData("radio", "Radio and audio", ComponentGroup.Untracked, null, null)]
    [InlineData("body", "Body and glass", ComponentGroup.Untracked, null, null)]
    public void All_MatchesTheDocumentedDefaults(
        string key,
        string name,
        ComponentGroup group,
        int? defaultIntervalMiles,
        int? defaultIntervalMonths)
    {
        Assert.True(ComponentCatalog.TryGet(key, out var component));
        Assert.NotNull(component);

        Assert.Equal(key, component.Key);
        Assert.Equal(name, component.Name);
        Assert.Equal(group, component.Group);
        Assert.Equal(defaultIntervalMiles, component.DefaultIntervalMiles);
        Assert.Equal(defaultIntervalMonths, component.DefaultIntervalMonths);
    }

    [Fact]
    public void TryGet_ReturnsFalseForAnUnknownOrDifferentlyCasedKey()
    {
        Assert.True(ComponentCatalog.TryGet("engine-oil", out var engineOil));
        Assert.Equal("Engine oil", engineOil?.Name);

        Assert.False(ComponentCatalog.TryGet("engine_oil", out _));
        Assert.False(ComponentCatalog.TryGet("Engine", out _));
        Assert.False(ComponentCatalog.TryGet(string.Empty, out _));
    }
}
