"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signIn, signInAsDemo } from "@/features/auth/api";
import { Button, Field, FormProblem } from "@/features/auth/auth-form";
import type { FieldErrors } from "@/features/auth/problem";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);

  function openSignedInPage() {
    router.replace("/");
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await signIn(email, password);

    setPending(false);
    if (result.ok) {
      openSignedInPage();
      return;
    }

    setProblem(result.problem.message);
    setFieldErrors(result.problem.fieldErrors);
  }

  async function handleDemo() {
    setPending(true);
    setProblem(null);
    setFieldErrors({});

    const result = await signInAsDemo();

    setPending(false);
    if (result.ok) {
      openSignedInPage();
      return;
    }

    setProblem(result.problem.message);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
      <div className="w-full max-w-sm space-y-6">
        <header className="space-y-1">
          <p className="text-label uppercase tracking-wide text-scan">
            Vehicle Maintenance Tracker
          </p>
          <h1 className="text-heading">Sign in</h1>
          <p className="text-meta text-ink-muted">
            Maintenance history and car health at a glance.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {problem ? <FormProblem>{problem}</FormProblem> : null}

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
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            errors={fieldErrors.password}
          />

          <Button type="submit" pending={pending}>
            Sign in
          </Button>
        </form>

        <div className="space-y-3 border-t border-line pt-4">
          <Button variant="primary" pending={pending} onClick={handleDemo}>
            Explore demo
          </Button>
          <p className="text-center text-meta text-ink-muted">
            New here?{" "}
            <Link href="/register" className="text-scan underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
