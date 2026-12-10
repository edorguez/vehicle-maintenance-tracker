"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signUp } from "@/features/auth/api";
import { Button, Field, FormProblem } from "@/features/auth/auth-form";
import type { FieldErrors } from "@/features/auth/problem";

const passwordHint =
  "8–128 characters with upper case, lower case, a digit and a symbol.";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await signUp({ displayName, email, password });

    setPending(false);
    if (result.ok) {
      router.replace("/");
      router.refresh();
      return;
    }

    setProblem(result.problem.message);
    setFieldErrors(result.problem.fieldErrors);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
      <div className="w-full max-w-sm space-y-6">
        <header className="space-y-1">
          <p className="text-label uppercase tracking-wide text-scan">
            Vehicle Maintenance Tracker
          </p>
          <h1 className="text-heading">Create an account</h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {problem ? <FormProblem>{problem}</FormProblem> : null}

          <Field
            id="displayName"
            label="Display name"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={setDisplayName}
            errors={fieldErrors.displayName}
          />
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            errors={fieldErrors.email}
          />
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            errors={fieldErrors.password}
            hint={passwordHint}
          />

          <Button type="submit" pending={pending}>
            Create account
          </Button>
        </form>

        <p className="border-t border-line pt-4 text-center text-meta text-ink-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-scan underline">
            Sign in instead
          </Link>
        </p>
      </div>
    </main>
  );
}
