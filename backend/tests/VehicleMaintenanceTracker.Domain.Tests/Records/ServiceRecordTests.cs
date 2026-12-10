using VehicleMaintenanceTracker.Domain.Records;

namespace VehicleMaintenanceTracker.Domain.Tests.Records;

public sealed class ServiceRecordTests
{
    private static readonly DateOnly Today = new(2026, 12, 9);
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_StoresTheNormalisedRecord()
    {
        var id = Guid.CreateVersion7();
        var vehicleId = Guid.CreateVersion7();

        var record = ServiceRecord.Create(
            id,
            vehicleId,
            new ServiceRecordDetails(
                new DateOnly(2026, 12, 8),
                52_300,
                "  Tire replacement ",
                RecordCategory.Repair,
                540.00m,
                " Main Street Tire  ",
                "  Replaced all four  ",
                ["tires", "brakes"]),
            Now,
            Today);

        Assert.Equal(id, record.Id);
        Assert.Equal(vehicleId, record.VehicleId);
        Assert.Equal(new DateOnly(2026, 12, 8), record.PerformedOn);
        Assert.Equal(52_300, record.Mileage);
        Assert.Equal("Tire replacement", record.Title);
        Assert.Equal(RecordCategory.Repair, record.Category);
        Assert.Equal(540.00m, record.Cost);
        Assert.Equal("Main Street Tire", record.Shop);
        Assert.Equal("Replaced all four", record.Notes);
        Assert.Equal(["brakes", "tires"], record.ComponentKeys);
        Assert.Equal(Now, record.CreatedAt);
        Assert.Equal(Now, record.UpdatedAt);
    }

    [Fact]
    public void Create_WithZeroComponents_IsValid()
    {
        var record = CreateValid(componentKeys: []);

        Assert.Empty(record.ComponentKeys);
    }

    [Fact]
    public void Create_WithNullComponents_IsTreatedAsZeroComponents()
    {
        var record = ServiceRecord.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            new ServiceRecordDetails(
                new DateOnly(2026, 12, 8),
                52_300,
                "Tire replacement",
                RecordCategory.Repair,
                540.00m,
                null,
                null,
                null),
            Now,
            Today);

        Assert.Empty(record.ComponentKeys);
    }

    [Fact]
    public void Create_StoresBlankOptionalFieldsAsNull()
    {
        var record = CreateValid(shop: "  ", notes: "");

        Assert.Null(record.Shop);
        Assert.Null(record.Notes);
    }

    [Fact]
    public void Create_TrimsComponentKeysAndReturnsThemInKeyOrder()
    {
        var record = CreateValid(componentKeys: [" tires ", "engine-oil"]);

        Assert.Equal(["engine-oil", "tires"], record.ComponentKeys);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithoutTitle_IsRejected(string? title)
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(title: title));

        Assert.True(error.Errors.ContainsKey("title"));
    }

    [Fact]
    public void Create_WithTitleOverTheLimit_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(title: new string('t', 121)));

        Assert.True(error.Errors.ContainsKey("title"));
    }

    [Fact]
    public void Create_AcceptsTitleAtTheLimit()
    {
        var record = CreateValid(title: new string('t', 120));

        Assert.Equal(120, record.Title.Length);
    }

    [Fact]
    public void Create_WithoutPerformedOn_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => ServiceRecord.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                new ServiceRecordDetails(
                    null,
                    52_300,
                    "Tire replacement",
                    RecordCategory.Repair,
                    540.00m,
                    null,
                    null,
                    []),
                Now,
                Today));

        Assert.True(error.Errors.ContainsKey("performedOn"));
    }

    [Theory]
    [InlineData(1949, 12, 31)]
    [InlineData(2026, 12, 11)]
    [InlineData(2027, 1, 1)]
    public void Create_WithDateOutsideTheAllowedRange_IsRejected(int year, int month, int day)
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(performedOn: new DateOnly(year, month, day)));

        Assert.True(error.Errors.ContainsKey("performedOn"));
    }

    [Theory]
    [InlineData(1950, 1, 1)]
    [InlineData(2026, 12, 9)]
    [InlineData(2026, 12, 10)]
    public void Create_AcceptsDatesFrom1950ThroughUtcTomorrow(int year, int month, int day)
    {
        var performedOn = new DateOnly(year, month, day);

        var record = CreateValid(performedOn: performedOn);

        Assert.Equal(performedOn, record.PerformedOn);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(2_000_001)]
    public void Create_WithMileageOutsideTheAllowedRange_IsRejected(int mileage)
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(mileage: mileage));

        Assert.True(error.Errors.ContainsKey("mileage"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2_000_000)]
    public void Create_AcceptsMileageBoundaries(int mileage)
    {
        var record = CreateValid(mileage: mileage);

        Assert.Equal(mileage, record.Mileage);
    }

    [Fact]
    public void Create_WithoutMileage_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(mileage: null));

        Assert.True(error.Errors.ContainsKey("mileage"));
    }

    [Fact]
    public void Create_WithoutCategory_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(category: null));

        Assert.True(error.Errors.ContainsKey("category"));
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(1_000_000.01)]
    [InlineData(1.001)]
    public void Create_WithInvalidCost_IsRejected(decimal cost)
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(cost: cost));

        Assert.True(error.Errors.ContainsKey("cost"));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("540.00")]
    [InlineData("1000000.00")]
    public void Create_AcceptsCostBoundariesAndTwoDecimals(string cost)
    {
        var record = CreateValid(cost: decimal.Parse(cost, System.Globalization.CultureInfo.InvariantCulture));

        Assert.Equal(decimal.Parse(cost, System.Globalization.CultureInfo.InvariantCulture), record.Cost);
    }

    [Fact]
    public void Create_WithoutCost_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(cost: null));

        Assert.True(error.Errors.ContainsKey("cost"));
    }

    [Fact]
    public void Create_WithOptionalFieldsOverTheirLimits_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(
                shop: new string('s', 161),
                notes: new string('n', 2001)));

        Assert.True(error.Errors.ContainsKey("shop"));
        Assert.True(error.Errors.ContainsKey("notes"));
    }

    [Fact]
    public void Create_AcceptsOptionalFieldsAtTheirLimits()
    {
        var record = CreateValid(
            shop: new string('s', 160),
            notes: new string('n', 2000));

        Assert.Equal(160, record.Shop!.Length);
        Assert.Equal(2000, record.Notes!.Length);
    }

    [Fact]
    public void Create_WithAnUnknownComponentKey_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(componentKeys: ["tires", "moon-roof"]));

        Assert.True(error.Errors.ContainsKey("componentKeys"));
    }

    [Fact]
    public void Create_WithARepeatedComponentKey_IsRejected()
    {
        var error = Assert.Throws<ServiceRecordValidationException>(
            () => CreateValid(componentKeys: ["tires", "tires"]));

        Assert.True(error.Errors.ContainsKey("componentKeys"));
    }

    [Fact]
    public void Create_AcceptsEveryCatalogKey()
    {
        var keys = VehicleMaintenanceTracker.Domain.Components.ComponentCatalog.All
            .Select(component => component.Key)
            .ToArray();

        var record = CreateValid(componentKeys: keys);

        Assert.Equal(keys.OrderBy(key => key, StringComparer.Ordinal), record.ComponentKeys);
    }

    [Fact]
    public void Update_ReplacesTheDetailsAndKeepsIdentityAndCreatedAt()
    {
        var id = Guid.CreateVersion7();
        var vehicleId = Guid.CreateVersion7();
        var record = ServiceRecord.Create(
            id,
            vehicleId,
            new ServiceRecordDetails(
                new DateOnly(2026, 12, 8),
                52_300,
                "Tire replacement",
                RecordCategory.Repair,
                540.00m,
                "Main Street Tire",
                "Replaced all four",
                ["tires"]),
            Now,
            Today);
        var updatedAt = Now.AddHours(2);

        record.Update(
            new ServiceRecordDetails(
                new DateOnly(2026, 12, 10),
                52_500,
                "  Front brake pads ",
                RecordCategory.Maintenance,
                89.50m,
                " ",
                "",
                ["brakes", "engine-oil"]),
            updatedAt,
            Today);

        Assert.Equal(id, record.Id);
        Assert.Equal(vehicleId, record.VehicleId);
        Assert.Equal(Now, record.CreatedAt);
        Assert.Equal(updatedAt, record.UpdatedAt);
        Assert.Equal(new DateOnly(2026, 12, 10), record.PerformedOn);
        Assert.Equal(52_500, record.Mileage);
        Assert.Equal("Front brake pads", record.Title);
        Assert.Equal(RecordCategory.Maintenance, record.Category);
        Assert.Equal(89.50m, record.Cost);
        Assert.Null(record.Shop);
        Assert.Null(record.Notes);
        Assert.Equal(["brakes", "engine-oil"], record.ComponentKeys);
    }

    [Fact]
    public void Update_WithInvalidDetails_ThrowsAndLeavesTheRecordUnchanged()
    {
        var record = CreateValid();

        var error = Assert.Throws<ServiceRecordValidationException>(
            () => record.Update(
                new ServiceRecordDetails(
                    new DateOnly(2026, 12, 10),
                    52_500,
                    null,
                    RecordCategory.Repair,
                    540.00m,
                    null,
                    null,
                    ["brakes"]),
                Now.AddHours(1),
                Today));

        Assert.True(error.Errors.ContainsKey("title"));
        Assert.Equal("Tire replacement", record.Title);
        Assert.Equal(52_300, record.Mileage);
        Assert.Equal(["tires"], record.ComponentKeys);
        Assert.Equal(Now, record.UpdatedAt);
    }

    [Fact]
    public void Update_WithZeroComponents_RemovesEveryComponent()
    {
        var record = CreateValid(componentKeys: ["tires", "brakes"]);

        record.Update(Details(componentKeys: []), Now.AddHours(1), Today);

        Assert.Empty(record.ComponentKeys);
    }

    [Fact]
    public void Update_ReturnsComponentsInKeyOrder()
    {
        var record = CreateValid(componentKeys: ["tires", "brakes"]);

        record.Update(Details(componentKeys: ["tires", "engine-oil", "brakes"]), Now.AddHours(1), Today);

        Assert.Equal(["brakes", "engine-oil", "tires"], record.ComponentKeys);
    }

    [Fact]
    public void Update_WithAnUnknownComponentKey_IsRejected()
    {
        var record = CreateValid();

        var error = Assert.Throws<ServiceRecordValidationException>(
            () => record.Update(Details(componentKeys: ["moon-roof"]), Now.AddHours(1), Today));

        Assert.True(error.Errors.ContainsKey("componentKeys"));
    }

    private static ServiceRecordDetails Details(
        DateOnly? performedOn = null,
        int? mileage = 52_300,
        string? title = "Tire replacement",
        RecordCategory? category = RecordCategory.Repair,
        decimal? cost = 540.00m,
        string? shop = "Main Street Tire",
        string? notes = "Replaced all four",
        IReadOnlyList<string>? componentKeys = null) =>
        new(
            performedOn ?? new DateOnly(2026, 12, 8),
            mileage,
            title,
            category,
            cost,
            shop,
            notes,
            componentKeys ?? ["tires"]);

    private static ServiceRecord CreateValid(
        DateOnly? performedOn = null,
        int? mileage = 52_300,
        string? title = "Tire replacement",
        RecordCategory? category = RecordCategory.Repair,
        decimal? cost = 540.00m,
        string? shop = "Main Street Tire",
        string? notes = "Replaced all four",
        IReadOnlyList<string>? componentKeys = null) =>
        ServiceRecord.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            new ServiceRecordDetails(
                performedOn ?? new DateOnly(2026, 12, 8),
                mileage,
                title,
                category,
                cost,
                shop,
                notes,
                componentKeys ?? ["tires"]),
            Now,
            Today);
}
