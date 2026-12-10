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
            // netstandard is a framework facade, not a package. The coverage
            // extension adds it at runtime when it instruments the assembly.
            .Where(name =>
                !name.StartsWith("System", StringComparison.Ordinal) &&
                name != "netstandard")
            .ToArray();

        Assert.Empty(references);
    }
}
