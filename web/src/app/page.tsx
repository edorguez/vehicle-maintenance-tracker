"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadSession, signOut, type SessionState } from "@/features/auth/api";
import { Button } from "@/features/auth/auth-form";

/**
 * The signed-in landing page until the app shell (Task 10) takes over. The
 * proxy already blocks requests without an Identity cookie; loading the user
 * also catches an expired session.
 */
export default function Home() {
  const router = useRouter();
  const [session, setSession] = useState<SessionState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    loadSession().then((result) => {
      if (!active) {
        return;
      }

      if (result.status === "signed-out") {
        router.replace("/login");
        return;
      }

      setSession(result);
    });

    return () => {
      active = false;
    };
  }, [router, attempt]);

  function retry() {
    setSession(null);
    setAttempt((current) => current + 1);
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

        {session?.status === "signed-in" ? (
          <div className="space-y-4">
            <p className="text-body">
              Signed in as {session.user.displayName}
              {session.user.isDemo ? (
                <span className="ml-2 rounded-control border border-scan px-1.5 py-0.5 text-label text-scan">
                  Demo
                </span>
              ) : null}
            </p>
            <Button pending={pending} onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        ) : session?.status === "unavailable" ? (
          <div className="space-y-3">
            <p
              role="alert"
              className="rounded-control border border-alert/60 bg-alert/10 px-3 py-2 text-meta text-alert"
            >
              Can&apos;t check your session right now. The API may be starting up.
            </p>
            <Button pending={false} onClick={retry}>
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
