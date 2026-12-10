using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Application.Vehicles;

public enum VehicleWriteStatus
{
    Success,
    Invalid,
    NotFound,
    Conflict,
}

/// <summary>The outcome of a create or update, ready for the endpoint to map.</summary>
public sealed record VehicleWriteResult(
    VehicleWriteStatus Status,
    Vehicle? Vehicle = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public static VehicleWriteResult Success(Vehicle vehicle) =>
        new(VehicleWriteStatus.Success, vehicle);

    public static VehicleWriteResult Invalid(IReadOnlyDictionary<string, string[]> errors) =>
        new(VehicleWriteStatus.Invalid, Errors: errors);

    public static VehicleWriteResult NotFound() => new(VehicleWriteStatus.NotFound);

    public static VehicleWriteResult Conflict() => new(VehicleWriteStatus.Conflict);
}
