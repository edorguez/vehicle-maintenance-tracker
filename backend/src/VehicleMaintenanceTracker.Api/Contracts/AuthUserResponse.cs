namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>The signed-in account returned by the auth endpoints.</summary>
/// <param name="Id">UUIDv7 account id.</param>
/// <param name="Email">Account email as registered.</param>
/// <param name="DisplayName">Name shown in the app.</param>
/// <param name="HasVehicle">Whether onboarding has created the account's car.</param>
/// <param name="IsDemo">Whether this is the seeded demo account.</param>
public sealed record AuthUserResponse(
    Guid Id,
    string Email,
    string DisplayName,
    bool HasVehicle,
    bool IsDemo);
