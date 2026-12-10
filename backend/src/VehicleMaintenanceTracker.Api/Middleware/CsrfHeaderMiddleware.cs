namespace VehicleMaintenanceTracker.Api.Middleware;

/// <summary>
/// docs/api.md: every unsafe API request must send <c>X-CSRF: 1</c>. The cookie
/// is SameSite=Strict, and this header proves the request came from our client
/// rather than a cross-site form post. No CORS policy exists, so the browser
/// refuses cross-origin requests that try to add a custom header.
/// </summary>
public sealed class CsrfHeaderMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-CSRF";
    private const string RequiredValue = "1";

    public async Task InvokeAsync(HttpContext context)
    {
        if (!RequiresCsrfHeader(context.Request) || HasValidHeader(context.Request))
        {
            await next(context);
            return;
        }

        await ApiProblems.WriteAsync(
            context,
            StatusCodes.Status403Forbidden,
            "https://tools.ietf.org/html/rfc9110#section-15.5.4",
            "Missing or invalid CSRF header.",
            $"Unsafe API requests must send {HeaderName}: {RequiredValue}.");
    }

    private static bool RequiresCsrfHeader(HttpRequest request) =>
        request.Path.StartsWithSegments("/api") && !IsSafeMethod(request.Method);

    private static bool HasValidHeader(HttpRequest request) =>
        request.Headers[HeaderName] == RequiredValue;

    private static bool IsSafeMethod(string method) =>
        HttpMethods.IsGet(method) ||
        HttpMethods.IsHead(method) ||
        HttpMethods.IsOptions(method) ||
        HttpMethods.IsTrace(method);
}
