namespace VehicleMaintenanceTracker.Api.Contracts;

/// <summary>One component's calculated health.</summary>
/// <param name="Key">Fixed catalog key.</param>
/// <param name="Name">Catalog display name.</param>
/// <param name="Group">part, fluid or untracked.</param>
/// <param name="Status">Good, DueSoon, Overdue, NeedsRepair, NoData, or null when untracked.</param>
/// <param name="LifeRemaining">Clamped 0-1 estimate, or null when there is no estimate.</param>
/// <param name="LastServicedOn">Newest service record date covering the component.</param>
/// <param name="LastServicedMileage">Mileage of that newest service record.</param>
/// <param name="DueOn">Date the interval elapses, or null without a month interval.</param>
/// <param name="DueAtMileage">Mileage the interval elapses, or null without a mile interval.</param>
/// <param name="IntervalMiles">Effective mile interval, or null.</param>
/// <param name="IntervalMonths">Effective month interval, or null.</param>
/// <param name="IsCustomInterval">True when an override replaced the catalog defaults.</param>
/// <param name="TotalSpent">Sum of every record's full cost that includes this component.</param>
/// <param name="OpenIssue">The single open issue, or null.</param>
public sealed record ComponentHealthResponse(
    string Key,
    string Name,
    string Group,
    string? Status,
    double? LifeRemaining,
    DateOnly? LastServicedOn,
    int? LastServicedMileage,
    DateOnly? DueOn,
    int? DueAtMileage,
    int? IntervalMiles,
    int? IntervalMonths,
    bool IsCustomInterval,
    decimal TotalSpent,
    IssueResponse? OpenIssue);
