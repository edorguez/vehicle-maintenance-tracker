using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace VehicleMaintenanceTracker.Api.Middleware;

internal static class ProblemDetailsCamelCase
{
    /// <summary>
    /// docs/api.md: validation error keys are camelCase field names, while the
    /// validation metadata reports C# property names (for example "Password").
    /// </summary>
    public static void Apply(ProblemDetailsContext context)
    {
        if (context.ProblemDetails is not HttpValidationProblemDetails { Errors.Count: > 0 } validation)
        {
            return;
        }

        var rewritten = validation.Errors.ToDictionary(
            error => error.Key.Length == 0
                ? error.Key
                : JsonNamingPolicy.CamelCase.ConvertName(error.Key),
            error => error.Value);

        validation.Errors.Clear();
        foreach (var (key, value) in rewritten)
        {
            validation.Errors[key] = value;
        }
    }
}
