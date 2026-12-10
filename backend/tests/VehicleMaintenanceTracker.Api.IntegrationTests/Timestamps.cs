namespace VehicleMaintenanceTracker.Api.IntegrationTests;

/// <summary>
/// PostgreSQL's timestamptz stores microseconds, so Npgsql truncates the
/// sub-microsecond ticks of a DateTimeOffset on write. In-memory values keep the
/// full 100 ns .NET precision until they are read back, so round-tripped
/// timestamps are only equal at microsecond precision.
/// </summary>
internal static class Timestamps
{
    public static DateTimeOffset TruncateToMicroseconds(DateTimeOffset value) =>
        value.AddTicks(-(value.Ticks % TimeSpan.TicksPerMicrosecond));

    public static void AssertEqual(DateTimeOffset expected, DateTimeOffset actual) =>
        Assert.Equal(TruncateToMicroseconds(expected), TruncateToMicroseconds(actual));
}
