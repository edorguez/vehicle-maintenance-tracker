using VehicleMaintenanceTracker.Domain.Components;

namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>docs/api.md wire names for component groups.</summary>
public static class ComponentGroupNames
{
    public static string ToWire(ComponentGroup group) => group switch
    {
        ComponentGroup.Part => "part",
        ComponentGroup.Fluid => "fluid",
        _ => "untracked",
    };
}
