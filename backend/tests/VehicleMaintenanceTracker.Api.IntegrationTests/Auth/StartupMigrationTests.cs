using System.Net;
using Npgsql;

namespace VehicleMaintenanceTracker.Api.IntegrationTests.Auth;

[Collection(AuthTestCollection.Name)]
public sealed class StartupMigrationTests(AuthDatabaseFixture database)
{
    [Fact]
    public async Task Startup_AppliesMigrationsOnAnEmptyDatabase()
    {
        var databaseName = $"startup_{Guid.NewGuid():N}";
        await CreateDatabaseAsync(databaseName);

        var connectionString = new NpgsqlConnectionStringBuilder(database.ConnectionString)
        {
            Database = databaseName,
        }.ConnectionString;

        using var factory = new TestApiFactory(connectionString, database.KeysPath);
        using var client = AuthTestClient.Create(factory);

        // No explicit migration: the API must create the schema when it starts.
        using var response = await AuthTestClient.RegisterAsync(
            client, $"startup-{Guid.NewGuid():N}@example.com");

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private async Task CreateDatabaseAsync(string name)
    {
        await using var connection = new NpgsqlConnection(database.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = $"CREATE DATABASE \"{name}\"";
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }
}
