import { describe, expect, it } from "vitest";
import { readProblem } from "./problem";

describe("readProblem", () => {
  it("keeps camelCase field errors from ProblemDetails", () => {
    const problem = readProblem(
      {
        title: "One or more validation errors occurred.",
        errors: {
          email: ["The Email field is not a valid e-mail address."],
          password: ["Passwords must have at least one digit."],
        },
      },
      "Check the form and try again.",
    );

    expect(problem.message).toBe("One or more validation errors occurred.");
    expect(problem.fieldErrors).toEqual({
      email: ["The Email field is not a valid e-mail address."],
      password: ["Passwords must have at least one digit."],
    });
  });

  it("prefers detail over title for the summary message", () => {
    const problem = readProblem(
      {
        title: "Invalid email or password.",
        detail: "Check the email and password and try again.",
      },
      "fallback",
    );

    expect(problem.message).toBe("Check the email and password and try again.");
  });

  it("uses the fallback when the body is not a ProblemDetails object", () => {
    expect(readProblem("Bad Gateway", "Try again.")).toEqual({
      message: "Try again.",
      fieldErrors: {},
    });
    expect(readProblem(null, "Try again.")).toEqual({
      message: "Try again.",
      fieldErrors: {},
    });
  });

  it("ignores malformed error entries", () => {
    const problem = readProblem(
      { errors: { email: "not-an-array", password: [42, "real message"] } },
      "fallback",
    );

    expect(problem.fieldErrors).toEqual({ password: ["real message"] });
  });
});
