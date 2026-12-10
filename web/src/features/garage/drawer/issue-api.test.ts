import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteComponentIssue, reportComponentIssue } from "@/lib/api-client";
import { deleteProblem, reportProblem } from "./issue-api";

vi.mock("@/lib/api-client", () => ({
  reportComponentIssue: vi.fn(),
  deleteComponentIssue: vi.fn(),
}));

const reportMock = vi.mocked(reportComponentIssue);
const deleteMock = vi.mocked(deleteComponentIssue);

const issue = {
  id: "019b0000-0000-7000-8000-000000000010",
  componentKey: "suspension",
  note: "Knocking noise from the front left over bumps",
  reportedOn: "2026-12-04",
  createdAt: "2026-12-04T16:10:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("reportProblem", () => {
  it("posts the note to this component's issue endpoint", async () => {
    reportMock.mockResolvedValue({ data: issue } as never);

    await expect(reportProblem("suspension", issue.note)).resolves.toEqual({
      ok: true,
      issue,
    });
    expect(reportMock).toHaveBeenCalledWith({
      path: { key: "suspension" },
      body: { note: issue.note },
    });
  });

  it("returns the ProblemDetails detail for a second open issue", async () => {
    reportMock.mockResolvedValue({
      error: { detail: "This component already has an open problem." },
      response: { status: 409 },
    } as never);

    await expect(reportProblem("suspension", issue.note)).resolves.toEqual({
      ok: false,
      problem: {
        message: "This component already has an open problem.",
        fieldErrors: {},
      },
    });
  });

  it("has its own message when the failure carries no ProblemDetails", async () => {
    reportMock.mockResolvedValue({ response: { status: 500 } } as never);

    const result = await reportProblem("suspension", issue.note);

    expect(result.ok).toBe(false);
    expect(result.ok ? null : result.problem.message).toBe(
      "The problem could not be reported. Try again.",
    );
  });
});

describe("deleteProblem", () => {
  it("deletes the issue by id and reports success on 204", async () => {
    deleteMock.mockResolvedValue({ response: { status: 204 } } as never);

    await expect(deleteProblem(issue.id)).resolves.toEqual({ ok: true });
    expect(deleteMock).toHaveBeenCalledWith({ path: { id: issue.id } });
  });

  it("explains a failed delete instead of pretending it worked", async () => {
    deleteMock.mockResolvedValue({
      error: { detail: "The problem report no longer exists." },
      response: { status: 404 },
    } as never);

    await expect(deleteProblem(issue.id)).resolves.toEqual({
      ok: false,
      problem: { message: "The problem report no longer exists.", fieldErrors: {} },
    });
  });
});
