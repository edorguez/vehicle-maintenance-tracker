using VehicleMaintenanceTracker.Domain.Renewals;

namespace VehicleMaintenanceTracker.Domain.Tests.Renewals;

public sealed class RenewalTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 18, 30, 0, TimeSpan.Zero);
    private static readonly DateOnly Expiry = new(2026, 12, 30);

    /// <summary>
    /// A valid renewal with the given field replaced. Expiry is a required
    /// parameter so a test can pass <c>null</c> to mean "missing".
    /// </summary>
    private static RenewalDetails Details(
        DateOnly? expiresOn,
        RenewalType? type = RenewalType.Insurance,
        string? provider = "Example Mutual",
        decimal? cost = 720.00m,
        string? notes = "Policy 123") =>
        new(type, provider, expiresOn, cost, notes);

    [Fact]
    public void Create_StoresTheDocumentedFields()
    {
        var vehicleId = Guid.CreateVersion7();

        var renewal = Renewal.Create(Guid.CreateVersion7(), vehicleId, Details(Expiry), Now);

        Assert.Equal(vehicleId, renewal.VehicleId);
        Assert.Equal(RenewalType.Insurance, renewal.Type);
        Assert.Equal("Example Mutual", renewal.Provider);
        Assert.Equal(new DateOnly(2026, 12, 30), renewal.ExpiresOn);
        Assert.Equal(720.00m, renewal.Cost);
        Assert.Equal("Policy 123", renewal.Notes);
        Assert.Equal(Now, renewal.CreatedAt);
        Assert.Equal(Now, renewal.UpdatedAt);
    }

    [Fact]
    public void Create_TrimsOptionalTextAndStoresBlanksAsNull()
    {
        var renewal = Renewal.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            Details(Expiry, provider: "  Example Mutual  ", notes: "   "),
            Now);

        Assert.Equal("Example Mutual", renewal.Provider);
        Assert.Null(renewal.Notes);
    }

    [Fact]
    public void Create_WithNoCostOrProvider_IsValid()
    {
        var renewal = Renewal.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            Details(Expiry, provider: null, cost: null, notes: null),
            Now);

        Assert.Null(renewal.Provider);
        Assert.Null(renewal.Cost);
        Assert.Null(renewal.Notes);
    }

    [Fact]
    public void Create_WithoutAType_ReportsTheTypeField()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), Details(Expiry, type: null), Now));

        Assert.Equal(["type"], exception.Errors.Keys.ToArray());
    }

    [Fact]
    public void Create_WithoutAnExpiryDate_ReportsTheExpiryField()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                Details(expiresOn: null),
                Now));

        Assert.Equal(["expiresOn"], exception.Errors.Keys.ToArray());
    }

    [Fact]
    public void Create_WithAnExpiryBefore1950_IsRejected()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                Details(expiresOn: new DateOnly(1949, 12, 31)),
                Now));

        Assert.Equal(["expiresOn"], exception.Errors.Keys.ToArray());
    }

    [Fact]
    public void Create_WithAProviderOver160Characters_IsRejected()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                Details(Expiry, provider: new string('a', Renewal.ProviderMaxLength + 1)),
                Now));

        Assert.Equal(["provider"], exception.Errors.Keys.ToArray());
    }

    [Fact]
    public void Create_WithNotesOver2000Characters_IsRejected()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                Details(Expiry, notes: new string('a', Renewal.NotesMaxLength + 1)),
                Now));

        Assert.Equal(["notes"], exception.Errors.Keys.ToArray());
    }

    [Theory]
    [InlineData(-0.01)]
    [InlineData(1_000_000.01)]
    [InlineData(12.345)]
    public void Create_WithAnInvalidCost_IsRejected(double cost)
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                Details(Expiry, cost: (decimal)cost),
                Now));

        Assert.Equal(["cost"], exception.Errors.Keys.ToArray());
    }

    [Fact]
    public void Create_WithEveryFieldWrong_ReportsEveryError()
    {
        var exception = Assert.Throws<RenewalValidationException>(
            () => Renewal.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                new RenewalDetails(
                    null,
                    new string('a', Renewal.ProviderMaxLength + 1),
                    null,
                    -1m,
                    new string('a', Renewal.NotesMaxLength + 1)),
                Now));

        Assert.Equal(
            ["cost", "expiresOn", "notes", "provider", "type"],
            exception.Errors.Keys.Order(StringComparer.Ordinal).ToArray());
    }

    [Fact]
    public void Update_ReplacesTheFieldsAndKeepsIdVehicleAndCreationInstant()
    {
        var id = Guid.CreateVersion7();
        var vehicleId = Guid.CreateVersion7();
        var renewal = Renewal.Create(id, vehicleId, Details(Expiry), Now);
        var later = Now.AddDays(1);

        renewal.Update(Details(new DateOnly(2027, 3, 1), RenewalType.Inspection, null, null, "Renewed"), later);

        Assert.Equal(id, renewal.Id);
        Assert.Equal(vehicleId, renewal.VehicleId);
        Assert.Equal(RenewalType.Inspection, renewal.Type);
        Assert.Null(renewal.Provider);
        Assert.Equal(new DateOnly(2027, 3, 1), renewal.ExpiresOn);
        Assert.Null(renewal.Cost);
        Assert.Equal("Renewed", renewal.Notes);
        Assert.Equal(Now, renewal.CreatedAt);
        Assert.Equal(later, renewal.UpdatedAt);
    }

    [Fact]
    public void Update_WithAnInvalidValue_LeavesTheStoredDocumentUntouched()
    {
        var renewal = Renewal.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), Details(Expiry), Now);

        Assert.Throws<RenewalValidationException>(
            () => renewal.Update(Details(Expiry, cost: -5m), Now.AddDays(1)));

        Assert.Equal("Example Mutual", renewal.Provider);
        Assert.Equal(new DateOnly(2026, 12, 30), renewal.ExpiresOn);
        Assert.Equal(720.00m, renewal.Cost);
        Assert.Equal(Now, renewal.UpdatedAt);
    }
}
