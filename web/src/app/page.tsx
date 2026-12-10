"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadCurrentUser, signOut } from "@/features/auth/api";
import { Button, FormProblem } from "@/features/auth/auth-form";
import type { AuthUserResponse } from "@/lib/api-client";

/**
 * The signed-in landing page until the app shell (Task 10) takes over. The
 * proxy already blocks requests without an Identity cookie; loading the user
 * also catches an expired session.
 */
export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUserResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    loadCurrentUser().then((current) => {
      if (!active) {
        return;
      }

      if (current.kind === "signedIn") {
        setUser(current.user);
      } else if (current.kind === "signedOut") {
        router.replace("/login");
      } else {
        setLoadError(current.message);
      }
    });

    return () => {
      active = false;
    };
  }, [router]);

  async function retrySession() {
    setChecking(true);
    const current = await loadCurrentUser();
    setChecking(false);

    if (current.kind === "signedIn") {
      setUser(current.user);
      setLoadError(null);
    } else if (current.kind === "signedOut") {
      router.replace("/login");
    } else {
      setLoadError(current.message);
    }
  }

  async function handleSignOut() {
    setPending(true);
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
      <div className="w-full max-w-md space-y-6 rounded-panel border border-line bg-panel p-8">
        <header className="space-y-1">
          <h1 className="text-heading">Vehicle Maintenance Tracker</h1>
          <p className="text-meta text-ink-muted">
            Maintenance history and car health at a glance.
          </p>
        </header>

        {user ? (
          <div className="space-y-4">
            <p className="text-body">
              Signed in as {user.displayName}
              {user.isDemo ? (
                <span className="ml-2 rounded-control border border-scan px-1.5 py-0.5 text-label text-scan">
                  Demo
                </span>
              ) : null}
            </p>
            <Button pending={pending} onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        ) : loadError ? (
          <div className="space-y-3">
            <FormProblem>{loadError}</FormProblem>
            <Button pending={checking} onClick={retrySession}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="text-meta text-ink-muted" aria-live="polite">
            Checking your session…
          </p>
        )}
      </div>
    </main>
  );
}
