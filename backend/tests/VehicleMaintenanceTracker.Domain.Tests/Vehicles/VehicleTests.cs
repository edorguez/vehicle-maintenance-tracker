using VehicleMaintenanceTracker.Domain.Vehicles;

namespace VehicleMaintenanceTracker.Domain.Tests.Vehicles;

public sealed class VehicleTests
{
    private static readonly DateOnly Today = new(2026, 12, 9);
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_StoresTheNormalisedDetails()
    {
        var id = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();

        var vehicle = Vehicle.Create(
            id,
            ownerId,
            new VehicleDetails(
                "  Toyota ",
                " Corolla  ",
                2019,
                "  Daily ",
                " ABC1234 ",
                " 1abcde4ef5gh67890 ",
                "  Commute car  "),
            currentMileage: 52_300,
            Now,
            Today);

        Assert.Equal(id, vehicle.Id);
        Assert.Equal(ownerId, vehicle.OwnerId);
        Assert.Equal("Toyota", vehicle.Make);
        Assert.Equal("Corolla", vehicle.Model);
        Assert.Equal(2019, vehicle.Year);
        Assert.Equal("Daily", vehicle.Nickname);
        Assert.Equal("ABC1234", vehicle.Plate);
        Assert.Equal("1ABCDE4EF5GH67890", vehicle.Vin);
        Assert.Equal(52_300, vehicle.CurrentMileage);
        Assert.Equal("Commute car", vehicle.Notes);
        Assert.Equal(Now, vehicle.CreatedAt);
        Assert.Equal(Now, vehicle.UpdatedAt);
    }

    [Fact]
    public void Create_StoresBlankOptionalFieldsAsNull()
    {
        var vehicle = CreateValid(vin: "   ", nickname: " ", plate: "", notes: "  ");

        Assert.Null(vehicle.Nickname);
        Assert.Null(vehicle.Plate);
        Assert.Null(vehicle.Vin);
        Assert.Null(vehicle.Notes);
    }

    [Theory]
    [InlineData("", "model")]
    [InlineData("   ", "model")]
    [InlineData("make", "")]
    [InlineData("make", "\t")]
    public void Create_WithoutMakeOrModel_IsRejected(string? make, string? model)
    {
        var error = Assert.Throws<VehicleValidationException>(
            () => Vehicle.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                new VehicleDetails(make, model, 2019, null, null, null, null),
                0,
                Now,
                Today));

        Assert.True(error.Errors.ContainsKey(make is null or "" or "   " ? "make" : "model"));
    }

    [Theory]
    [InlineData(1949)]
    [InlineData(2028)]
    public void Create_WithYearOutsideTheAllowedRange_IsRejected(int year)
    {
        var error = Assert.Throws<VehicleValidationException>(
            () => CreateValid(year: year));

        Assert.True(error.Errors.ContainsKey("year"));
    }

    [Theory]
    [InlineData(1950)]
    [InlineData(2026)]
    [InlineData(2027)]
    public void Create_AcceptsYearsFrom1950ThroughUtcNextYear(int year)
    {
        var vehicle = CreateValid(year: year);

        Assert.Equal(year, vehicle.Year);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(2_000_001)]
    public void Create_WithMileageOutsideTheAllowedRange_IsRejected(int mileage)
    {
        var error = Assert.Throws<VehicleValidationException>(
            () => CreateValid(currentMileage: mileage));

        Assert.True(error.Errors.ContainsKey("currentMileage"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2_000_000)]
    public void Create_AcceptsMileageBoundaries(int mileage)
    {
        var vehicle = CreateValid(currentMileage: mileage);

        Assert.Equal(mileage, vehicle.CurrentMileage);
    }

    [Theory]
    [InlineData("1ABCDE4EF5GH6789")]   // 16 characters
    [InlineData("1ABCDE4EF5GH678901")] // 18 characters
    [InlineData("1ABCDE4EF5GI67890")]  // contains I
    [InlineData("1ABCDE4EF5GO67890")]  // contains O
    [InlineData("1ABCDE4EF5GQ67890")]  // contains Q
    [InlineData("1ABCDE4EF5G-67890")]  // contains a symbol
    public void Create_WithMalformedVin_IsRejected(string vin)
    {
        var error = Assert.Throws<VehicleValidationException>(
            () => CreateValid(vin: vin));

        Assert.True(error.Errors.ContainsKey("vin"));
    }

    [Fact]
    public void Create_AcceptsLowercaseVinAndStoresItUppercase()
    {
        var vehicle = CreateValid(vin: "1abcde4ef5gh67890");

        Assert.Equal("1ABCDE4EF5GH67890", vehicle.Vin);
    }

    [Fact]
    public void Create_WithOptionalFieldsOverTheirLimit_IsRejected()
    {
        var error = Assert.Throws<VehicleValidationException>(
            () => CreateValid(
                nickname: new string('n', 81),
                plate: new string('p', 21),
                notes: new string('x', 2001)));

        Assert.True(error.Errors.ContainsKey("nickname"));
        Assert.True(error.Errors.ContainsKey("plate"));
        Assert.True(error.Errors.ContainsKey("notes"));
    }

    [Fact]
    public void Create_AcceptsOptionalFieldsAtTheirLimit()
    {
        var vehicle = CreateValid(
            nickname: new string('n', 80),
            plate: new string('p', 20),
            notes: new string('x', 2000));

        Assert.Equal(80, vehicle.Nickname!.Length);
        Assert.Equal(20, vehicle.Plate!.Length);
        Assert.Equal(2000, vehicle.Notes!.Length);
    }

    [Fact]
    public void UpdateDetails_ChangesTheDetailsAndUpdatedAtButNotTheMileageOrCreationTime()
    {
        var createdAt = Now;
        var updatedAt = Now.AddDays(1);
        var vehicle = CreateValid();

        vehicle.UpdateDetails(
            new VehicleDetails("Honda", "Civic", 2020, null, null, null, "Updated"),
            updatedAt,
            Today);

        Assert.Equal("Honda", vehicle.Make);
        Assert.Equal("Civic", vehicle.Model);
        Assert.Equal(2020, vehicle.Year);
        Assert.Null(vehicle.Nickname);
        Assert.Equal("Updated", vehicle.Notes);
        Assert.Equal(52_300, vehicle.CurrentMileage);
        Assert.Equal(createdAt, vehicle.CreatedAt);
        Assert.Equal(updatedAt, vehicle.UpdatedAt);
    }

    [Fact]
    public void UpdateDetails_WithInvalidDetails_LeavesTheVehicleUnchanged()
    {
        var vehicle = CreateValid();

        Assert.Throws<VehicleValidationException>(
            () => vehicle.UpdateDetails(
                new VehicleDetails("Honda", "Civic", 1949, null, null, null, null),
                Now.AddDays(1),
                Today));

        Assert.Equal("Toyota", vehicle.Make);
        Assert.Equal("Corolla", vehicle.Model);
        Assert.Equal(2019, vehicle.Year);
        Assert.Equal(Now, vehicle.UpdatedAt);
    }

    [Fact]
    public void UpdateMileage_ReplacesTheReadingAndKeepsTheDetails()
    {
        var vehicle = CreateValid();
        var correctedAt = Now.AddHours(1);

        vehicle.UpdateMileage(51_000, highestRecordMileage: null, correctedAt);

        Assert.Equal(51_000, vehicle.CurrentMileage);
        Assert.Equal(correctedAt, vehicle.UpdatedAt);
        Assert.Equal(Now, vehicle.CreatedAt);
        Assert.Equal("Toyota", vehicle.Make);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2_000_000)]
    public void UpdateMileage_AcceptsTheBoundaries(int mileage)
    {
        var vehicle = CreateValid();

        vehicle.UpdateMileage(mileage, highestRecordMileage: null, Now.AddHours(1));

        Assert.Equal(mileage, vehicle.CurrentMileage);
    }

    [Fact]
    public void UpdateMileage_BelowTheHighestRecordMileage_IsRejectedAndKeepsTheReading()
    {
        // docs/domain.md: a manual correction may lower the odometer, but not
        // below the highest mileage already recorded on a service record.
        var vehicle = CreateValid();

        var exception = Assert.Throws<VehicleValidationException>(
            () => vehicle.UpdateMileage(45_000, highestRecordMileage: 46_200, Now.AddHours(1)));

        Assert.Contains("mileage", exception.Errors.Keys, StringComparer.Ordinal);
        Assert.Equal(52_300, vehicle.CurrentMileage);
        Assert.Equal(Now, vehicle.UpdatedAt);
    }

    [Theory]
    [InlineData(46_200)]
    [InlineData(50_000)]
    public void UpdateMileage_AtOrAboveTheHighestRecordMileage_IsAccepted(int mileage)
    {
        var vehicle = CreateValid();

        vehicle.UpdateMileage(mileage, highestRecordMileage: 46_200, Now.AddHours(1));

        Assert.Equal(mileage, vehicle.CurrentMileage);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(2_000_001)]
    public void UpdateMileage_OutsideTheAllowedRange_IsRejectedAndLeavesTheReading(int mileage)
    {
        var vehicle = CreateValid();

        var exception = Assert.Throws<VehicleValidationException>(
            () => vehicle.UpdateMileage(mileage, highestRecordMileage: null, Now.AddHours(1)));

        Assert.Contains("mileage", exception.Errors.Keys, StringComparer.Ordinal);
        Assert.Equal(52_300, vehicle.CurrentMileage);
        Assert.Equal(Now, vehicle.UpdatedAt);
    }

    private static Vehicle CreateValid(
        string? make = "Toyota",
        string? model = "Corolla",
        int? year = 2019,
        string? nickname = "Daily",
        string? plate = "ABC1234",
        string? vin = "1ABCDE4EF5GH67890",
        string? notes = "Commute car",
        int currentMileage = 52_300) =>
        Vehicle.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            new VehicleDetails(make, model, year, nickname, plate, vin, notes),
            currentMileage,
            Now,
            Today);
}
