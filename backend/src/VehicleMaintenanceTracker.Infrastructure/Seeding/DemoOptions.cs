namespace VehicleMaintenanceTracker.Infrastructure.Seeding;

/// <summary>
/// The demo account from docs/domain.md. The values are development defaults, and
/// <c>appsettings.json</c> enables the demo the same way compose.yaml does, so the
/// documented password belongs to a seeded account on any host that runs the API
/// with default configuration. A host that must not expose it sets
/// <c>Demo:Enabled=false</c>: seeding is skipped and <c>/auth/demo</c> answers 404.
/// </summary>
public sealed class DemoOptions
{
    public const string SectionName = "Demo";

    /// <summary>Seeds and serves the demo account only when true.</summary>
    public bool Enabled { get; set; }

    public string Email { get; set; } = "demo@vehicle-maintenance-tracker.app";

    public string Password { get; set; } = "Demo!2345";

    public string DisplayName { get; set; } = "Alex Rivera";
}
