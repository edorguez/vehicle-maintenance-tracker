namespace VehicleMaintenanceTracker.Api.Middleware;

internal static class ApiProblems
{
    public static Task WriteAsync(
        HttpContext context,
        int statusCode,
        string type,
        string title,
        string detail) =>
        TypedResults.Problem(
            detail: detail,
            instance: context.Request.Path,
            statusCode: statusCode,
            title: title,
            type: type).ExecuteAsync(context);
}
