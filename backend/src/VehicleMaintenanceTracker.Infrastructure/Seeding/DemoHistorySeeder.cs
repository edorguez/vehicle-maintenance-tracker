using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using VehicleMaintenanceTracker.Domain.Issues;
using VehicleMaintenanceTracker.Domain.Records;
using VehicleMaintenanceTracker.Domain.Renewals;
using VehicleMaintenanceTracker.Domain.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Identity;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Infrastructure.Seeding;

/// <summary>
/// Seeds the demo car and its history from docs/domain.md. Every date is
/// relative to the seeding day so the documented statuses stay meaningful.
/// The car is the idempotency marker: once it exists the history is never
/// recreated, so records the demo user deletes stay deleted.
/// </summary>
public sealed class DemoHistorySeeder(
    VehicleMaintenanceTrackerDbContext context,
    UserManager<ApplicationUser> userManager,
    IOptions<DemoOptions> options,
    TimeProvider timeProvider)
{
    private const int DemoMileage = 52_300;

    public async Task EnsureSeededHistoryAsync(CancellationToken cancellationToken = default)
    {
        var demo = options.Value;

        if (!demo.Enabled)
        {
            throw new InvalidOperationException("The demo account is disabled.");
        }

        var user = await userManager.FindByEmailAsync(demo.Email)
            ?? throw new InvalidOperationException(
                "The demo account must be seeded before its history.");

        if (await context.Vehicles.AnyAsync(
                vehicle => vehicle.OwnerId == user.Id, cancellationToken))
        {
            return;
        }

        var now = timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var vehicleId = Guid.CreateVersion7();

        context.Vehicles.Add(Vehicle.Create(
            vehicleId,
            user.Id,
            new VehicleDetails("Toyota", "Corolla", 2019, "Daily", null, null, null),
            DemoMileage,
            now,
            today));

        foreach (var seed in Seeds)
        {
            context.ServiceRecords.Add(ServiceRecord.Create(
                Guid.CreateVersion7(),
                vehicleId,
                new ServiceRecordDetails(
                    today.AddMonths(-seed.MonthsAgo),
                    seed.Mileage,
                    seed.Title,
                    seed.Category,
                    seed.Cost,
                    null,
                    null,
                    seed.Components),
                now,
                today));
        }

        context.ComponentIssues.Add(ComponentIssue.Create(
            Guid.CreateVersion7(),
            vehicleId,
            "suspension",
            "Knocking noise from the front left over bumps",
            today.AddDays(-5),
            now));

        // docs/domain.md: Insurance in 21 days (DueSoon), Registration in 210 days
        // (Good) and Inspection 10 days ago (Overdue), all relative to today.
        foreach (var renewal in RenewalSeeds)
        {
            context.Renewals.Add(Renewal.Create(
                Guid.CreateVersion7(),
                vehicleId,
                new RenewalDetails(
                    Type: renewal.Type,
                    Provider: null,
                    ExpiresOn: today.AddDays(renewal.ExpiresInDays),
                    Cost: null,
                    Notes: null),
                now));
        }

        await context.SaveChangesAsync(cancellationToken);
    }

    private sealed record Seed(
        int MonthsAgo,
        int Mileage,
        string Title,
        RecordCategory Category,
        decimal Cost,
        IReadOnlyList<string> Components);

    /// <summary>docs/domain.md demo seed table, newest last.</summary>
    private static readonly Seed[] Seeds =
    [
        new(42, 11_300, "Battery replacement", RecordCategory.Repair, 189.00m, ["battery"]),
        new(
            31,
            20_800,
            "Cooling, brake and transmission fluid service",
            RecordCategory.Maintenance,
            310.00m,
            ["coolant", "brake-fluid", "transmission-fluid"]),
        new(
            14,
            38_300,
            "Front brake pads, rotors and suspension check",
            RecordCategory.Repair,
            465.00m,
            ["brakes", "suspension"]),
        new(
            12,
            40_300,
            "Tune-up: spark plugs, filters, exhaust check",
            RecordCategory.Maintenance,
            320.00m,
            ["engine", "exhaust"]),
        new(9, 43_000, "Bluetooth head unit install", RecordCategory.Upgrade, 260.00m, ["radio"]),
        new(7, 45_200, "Tire rotation and alignment", RecordCategory.Maintenance, 119.00m, ["tires", "steering"]),
        new(6, 46_200, "Annual state inspection", RecordCategory.Inspection, 25.00m, []),
        new(4, 47_700, "Oil and filter change", RecordCategory.Maintenance, 74.00m, ["engine-oil"]),
        new(2, 50_100, "Windshield replacement", RecordCategory.Repair, 340.00m, ["body"]),
        new(1, 51_400, "Interior detail and washer top-off", RecordCategory.Cosmetic, 45.00m, ["seats", "washer-fluid"]),
    ];

    private sealed record RenewalSeed(RenewalType Type, int ExpiresInDays);

    /// <summary>docs/domain.md demo renewals, relative to the seeding day.</summary>
    private static readonly RenewalSeed[] RenewalSeeds =
    [
        new(RenewalType.Insurance, 21),
        new(RenewalType.Registration, 210),
        new(RenewalType.Inspection, -10),
    ];
}
