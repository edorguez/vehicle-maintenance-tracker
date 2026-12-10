using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordListTests(AuthDatabaseFixture database)
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);

    [Fact]
    public async Task List_ReturnsNewestFirstWithMileageAsTheTieBreaker()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-order");

        await CreateAsync(client, ("mileage", 52_000), ("title", "Lowest"));
        await CreateAsync(client, ("mileage", 52_200), ("title", "Highest"));
        await CreateAsync(client, ("mileage", 52_100), ("title", "Middle"));

        using var response = await ServiceRecordTestClient.ListAsync(client);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(["Highest", "Middle", "Lowest"], page.Items.Select(item => item.Title));
    }

    [Fact]
    public async Task List_FiltersByComponent()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-component-filter");

        await CreateAsync(client, ("title", "Tires"), ("componentKeys", new[] { "tires" }));
        await CreateAsync(client, ("title", "Oil"), ("componentKeys", new[] { "engine-oil" }));

        using var response = await ServiceRecordTestClient.ListAsync(client, "component=tires");

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(1, page.Total);
        Assert.Equal("Tires", Assert.Single(page.Items).Title);
    }

    [Fact]
    public async Task List_FiltersByCategory()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-category-filter");

        await CreateAsync(client, ("title", "Repair"), ("category", "Repair"));
        await CreateAsync(client, ("title", "Maintenance"), ("category", "Maintenance"));

        using var response = await ServiceRecordTestClient.ListAsync(client, "category=Maintenance");

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(1, page.Total);
        Assert.Equal("Maintenance", Assert.Single(page.Items).Title);
    }

    [Fact]
    public async Task List_TreatsFromAndToAsInclusiveDates()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-date-filter");

        await CreateAsync(client, ("title", "Older"), ("performedOn", Today.AddDays(-5)));
        await CreateAsync(client, ("title", "From"), ("performedOn", Today.AddDays(-1)));
        await CreateAsync(client, ("title", "To"), ("performedOn", Today));

        var from = Today.AddDays(-1).ToString("yyyy-MM-dd");
        var to = Today.ToString("yyyy-MM-dd");
        using var response = await ServiceRecordTestClient.ListAsync(client, $"from={from}&to={to}");

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(2, page.Total);
        Assert.Equal(["To", "From"], page.Items.Select(item => item.Title));
    }

    [Fact]
    public async Task List_PaginatesAndReportsTheTotal()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-paging");

        await CreateAsync(client, ("title", "Newest"), ("performedOn", Today));
        await CreateAsync(client, ("title", "Middle"), ("performedOn", Today.AddDays(-1)));
        await CreateAsync(client, ("title", "Oldest"), ("performedOn", Today.AddDays(-2)));

        using var response = await ServiceRecordTestClient.ListAsync(client, "page=2&pageSize=2");

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(2, page.Page);
        Assert.Equal(2, page.PageSize);
        Assert.Equal(3, page.Total);
        Assert.Equal("Oldest", Assert.Single(page.Items).Title);
    }

    [Fact]
    public async Task List_DefaultsToTheFirstPageOfTwenty()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-defaults");

        await CreateAsync(client);

        using var response = await ServiceRecordTestClient.ListAsync(client);

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(1, page.Page);
        Assert.Equal(20, page.PageSize);
        Assert.Equal(1, page.Total);
    }

    [Fact]
    public async Task List_WithAHugePage_ReturnsAnEmptyPageInsteadOfFailing()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-huge-page");
        await CreateAsync(client);

        using var response = await ServiceRecordTestClient.ListAsync(
            client, $"page={int.MaxValue}&pageSize=100");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Empty(page.Items);
        Assert.Equal(1, page.Total);
        Assert.Equal(int.MaxValue, page.Page);
    }

    [Fact]
    public async Task List_ReturnsAnEmptyPageWhenThereAreNoRecords()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-empty");

        using var response = await ServiceRecordTestClient.ListAsync(client);

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Empty(page.Items);
        Assert.Equal(0, page.Total);
    }

    [Fact]
    public async Task List_OnlyReturnsTheSignedInUsersRecords()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var ownerClient = AuthTestClient.Create(factory);
        using var otherClient = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(ownerClient, "record-owner");
        await ServiceRecordTestClient.RegisterWithVehicleAsync(otherClient, "record-other");

        await CreateAsync(ownerClient, ("title", "Owner job"));
        await CreateAsync(otherClient, ("title", "Other job"));

        using var response = await ServiceRecordTestClient.ListAsync(otherClient);

        var page = await ServiceRecordTestClient.ReadPageAsync(response);
        Assert.Equal(1, page.Total);
        Assert.Equal("Other job", Assert.Single(page.Items).Title);
    }

    [Fact]
    public async Task List_WhenTheAccountHasNoVehicle_Returns404()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await VehicleTestClient.RegisterAsync(client, "record-list-no-car");

        using var response = await ServiceRecordTestClient.ListAsync(client);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("component=moon-roof")]
    [InlineData("category=repair")]
    [InlineData("category=Unknown")]
    [InlineData("from=2026-12-09&to=2026-12-08")]
    [InlineData("page=0")]
    [InlineData("page=-1")]
    [InlineData("pageSize=0")]
    [InlineData("pageSize=101")]
    public async Task List_WithInvalidFilters_Returns400(string query)
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-invalid-filter");

        using var response = await ServiceRecordTestClient.ListAsync(client, query);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>(
            TestContext.Current.CancellationToken);
        Assert.NotNull(problem);
        Assert.NotEmpty(problem.Errors);
    }

    private static async Task CreateAsync(
        HttpClient client,
        params (string Key, object? Value)[] overrides)
    {
        using var response = await ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(overrides));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
