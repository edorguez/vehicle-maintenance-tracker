using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace VehicleMaintenanceTracker.Infrastructure.Persistence;

public static class PostgresErrors
{
    /// <summary>
    /// True when a save was rejected by a unique index (SQLSTATE 23505). The
    /// provider detail stays in Infrastructure so endpoints can map duplicates
    /// without depending on Npgsql.
    /// </summary>
    public static bool IsUniqueViolation(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                return true;
            }
        }

        return false;
    }
}
