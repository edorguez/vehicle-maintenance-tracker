using VehicleMaintenanceTracker.Domain.Issues;

namespace VehicleMaintenanceTracker.Domain.Tests.Issues;

public sealed class ComponentIssueTests
{
    private static readonly DateOnly Today = new(2026, 12, 9);
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 18, 22, 0, TimeSpan.Zero);

    [Fact]
    public void Create_TrimsTheNoteAndUsesTodayAsReportedOn()
    {
        var issue = ComponentIssue.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "suspension",
            "  Knocking noise from the front left over bumps  ",
            Today,
            Now);

        Assert.Equal("suspension", issue.ComponentKey);
        Assert.Equal("Knocking noise from the front left over bumps", issue.Note);
        Assert.Equal(Today, issue.ReportedOn);
        Assert.Equal(Now, issue.CreatedAt);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithAnEmptyNote_ReportsTheNoteField(string? note)
    {
        var exception = Assert.Throws<ComponentIssueValidationException>(() =>
            ComponentIssue.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                "suspension",
                note,
                Today,
                Now));

        Assert.Contains("note", exception.Errors.Keys);
    }

    [Fact]
    public void Create_WithANoteLongerThanTheLimit_ReportsTheNoteField()
    {
        var note = new string('a', ComponentIssue.NoteMaxLength + 1);

        var exception = Assert.Throws<ComponentIssueValidationException>(() =>
            ComponentIssue.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                "suspension",
                note,
                Today,
                Now));

        Assert.Contains("note", exception.Errors.Keys);
    }

    [Fact]
    public void Create_WithAnUnknownComponentKey_ReportsTheKeyField()
    {
        var exception = Assert.Throws<ComponentIssueValidationException>(() =>
            ComponentIssue.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                "flux-capacitor",
                "A note",
                Today,
                Now));

        Assert.Contains("key", exception.Errors.Keys);
    }

    [Fact]
    public void Create_WithAnUntrackedComponentKey_ReportsTheKeyField()
    {
        var exception = Assert.Throws<ComponentIssueValidationException>(() =>
            ComponentIssue.Create(
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                "seats",
                "Torn driver seat",
                Today,
                Now));

        Assert.Contains("key", exception.Errors.Keys);
    }

    [Theory]
    [InlineData(0, 1, true)]   // same day, created later: resolves
    [InlineData(-1, 1, false)] // before the reported day: does not resolve
    [InlineData(1, 1, true)]   // after the reported day: resolves
    public void IsResolvedBy_RequiresTheServiceOnOrAfterTheReportedDay(
        int dayOffset,
        int createdSecondsAfterIssue,
        bool expected)
    {
        var issue = ComponentIssue.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "suspension",
            "Knocking noise",
            Today,
            Now);

        var resolved = issue.IsResolvedBy(
            Today.AddDays(dayOffset),
            Now.AddSeconds(createdSecondsAfterIssue));

        Assert.Equal(expected, resolved);
    }

    [Fact]
    public void IsResolvedBy_WithARecordCreatedBeforeTheIssue_DoesNotResolve()
    {
        var issue = ComponentIssue.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "suspension",
            "Knocking noise",
            Today,
            Now);

        Assert.False(issue.IsResolvedBy(Today, Now.AddTicks(-1)));
    }

    [Fact]
    public void IsResolvedBy_WithARecordCreatedInTheSameInstant_DoesNotResolve()
    {
        var issue = ComponentIssue.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "suspension",
            "Knocking noise",
            Today,
            Now);

        Assert.False(issue.IsResolvedBy(Today, Now));
    }
}
