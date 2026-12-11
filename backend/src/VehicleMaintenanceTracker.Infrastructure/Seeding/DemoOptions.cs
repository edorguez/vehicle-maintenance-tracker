namespace VehicleMaintenanceTracker.Infrastructure.Seeding;

/// <summary>
/// The demo account from docs/domain.md. The values are development defaults.
/// <c>Enabled</c> defaults to false: only <c>appsettings.Development.json</c> (the
/// Development environment) and compose.yaml set <c>Demo:Enabled</c>, so the
/// documented password never exists on a host that did not ask for it.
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
