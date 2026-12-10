using System.Diagnostics.CodeAnalysis;

namespace VehicleMaintenanceTracker.Domain.Components;

/// <summary>
/// docs/domain.md: the component catalog is fixed and lives in the Domain
/// project, not in the database. Keys are lower-case and compared ordinally.
/// </summary>
public static class ComponentCatalog
{
    private static readonly CatalogComponent[] Components =
    [
        new("engine", "Engine (tune-up)", ComponentGroup.Part, 30_000, 36),
        new("battery", "Battery", ComponentGroup.Part, null, 48),
        new("brakes", "Brakes", ComponentGroup.Part, 30_000, 36),
        new("tires", "Tires and wheels", ComponentGroup.Part, 6_000, 6),
        new("suspension", "Suspension", ComponentGroup.Part, 30_000, 24),
        new("steering", "Steering and alignment", ComponentGroup.Part, 12_000, 12),
        new("transmission", "Transmission", ComponentGroup.Part, 60_000, 60),
        new("exhaust", "Exhaust", ComponentGroup.Part, 30_000, 24),
        new("engine-oil", "Engine oil", ComponentGroup.Fluid, 5_000, 6),
        new("coolant", "Coolant", ComponentGroup.Fluid, 60_000, 60),
        new("brake-fluid", "Brake fluid", ComponentGroup.Fluid, 30_000, 36),
        new("transmission-fluid", "Transmission fluid", ComponentGroup.Fluid, 60_000, 48),
        new("washer-fluid", "Washer fluid", ComponentGroup.Fluid, null, 3),
        new("seats", "Seats", ComponentGroup.Untracked, null, null),
        new("radio", "Radio and audio", ComponentGroup.Untracked, null, null),
        new("body", "Body and glass", ComponentGroup.Untracked, null, null),
    ];

    private static readonly Dictionary<string, CatalogComponent> ByKey =
        Components.ToDictionary(component => component.Key, StringComparer.Ordinal);

    public static IReadOnlyList<CatalogComponent> All { get; } = Array.AsReadOnly(Components);

    public static IReadOnlyList<CatalogComponent> Tracked { get; } = Array.AsReadOnly(
        Components.Where(component => component.Group != ComponentGroup.Untracked).ToArray());

    public static IReadOnlyList<CatalogComponent> Untracked { get; } = Array.AsReadOnly(
        Components.Where(component => component.Group == ComponentGroup.Untracked).ToArray());

    public static bool TryGet(string key, [NotNullWhen(true)] out CatalogComponent? component) =>
        ByKey.TryGetValue(key, out component);
}
