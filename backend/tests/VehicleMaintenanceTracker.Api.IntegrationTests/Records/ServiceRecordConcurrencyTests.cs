using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using VehicleMaintenanceTracker.Api.IntegrationTests.Auth;
using VehicleMaintenanceTracker.Api.IntegrationTests.Vehicles;
using VehicleMaintenanceTracker.Infrastructure.Persistence;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Records;

[Collection(AuthTestCollection.Name)]
public sealed class ServiceRecordConcurrencyTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Create_WhenAConcurrentRequestRaisedTheOdometerFirst_DoesNotLowerIt()
    {
        using var factory = new TestApiFactory(database.ConnectionString, database.KeysPath);
        await factory.MigrateDatabaseAsync();
        using var client = AuthTestClient.Create(factory);
        var vehicle = await ServiceRecordTestClient.RegisterWithVehicleAsync(client, "record-race");

        using var lockScope = factory.Services.CreateScope();
        var lockContext = lockScope.ServiceProvider
            .GetRequiredService<VehicleMaintenanceTrackerDbContext>();
        await using var transaction = await lockContext.Database.BeginTransactionAsync(
            TestContext.Current.CancellationToken);

        // A concurrent request commits a higher reading. The service-record
        // request below still reads the old 52,300 before this commits.
        await lockContext.Database.ExecuteSqlAsync(
            $"UPDATE vehicles SET current_mileage = 52500 WHERE id = {vehicle.Id}",
            TestContext.Current.CancellationToken);

        var createTask = ServiceRecordTestClient.CreateAsync(
            client, ServiceRecordTestClient.Body(("mileage", 52_400)));

        await WaitForBlockedRequestAsync(lockContext, TestContext.Current.CancellationToken);

        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        using var response = await createTask;
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(52_400, (await ServiceRecordTestClient.ReadRecordAsync(response)).Mileage);

        using var vehicleResponse = await VehicleTestClient.GetAsync(client);
        var persisted = await VehicleTestClient.ReadVehicleAsync(vehicleResponse);
        Assert.Equal(52_500, persisted.CurrentMileage);
    }

    private static async Task WaitForBlockedRequestAsync(
        VehicleMaintenanceTrackerDbContext context,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < 100; attempt++)
        {
            var waiting = await context.Database
                .SqlQueryRaw<int>(
                    "SELECT count(*)::int AS \"Value\" FROM pg_locks WHERE NOT granted")
                .SingleAsync(cancellationToken);

            if (waiting > 0)
            {
                return;
            }

            await Task.Delay(50, cancellationToken);
        }

        Assert.Fail("The service-record request never blocked on the odometer row.");
    }
}
