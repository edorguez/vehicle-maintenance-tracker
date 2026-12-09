using System.Reflection;

namespace VehicleMaintenanceTracker.Domain.Tests;

public sealed class ArchitectureTests
{
    [Fact]
    public void Domain_ReferencesFrameworkAssembliesOnly()
    {
        // SPEC.md: "Domain has no package dependencies". A NuGet package pulled
        // into Domain would show up here as a non-framework assembly reference.
        var references = Assembly.Load("VehicleMaintenanceTracker.Domain")
            .GetReferencedAssemblies()
            .Select(reference => reference.Name)
            .OfType<string>()
            .Where(name => !name.StartsWith("System", StringComparison.Ordinal))
            .ToArray();

        Assert.Empty(references);
    }
}
