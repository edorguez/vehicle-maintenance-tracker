"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { RouteFade } from "@/components/shell/route-fade";
import { loadSession } from "@/features/auth/api";
import type { AuthUserResponse } from "@/lib/api-client";

const ONBOARDING = "/onboarding";

/**
 * Route guard for the signed-in area. A valid session without a car only gets
 * /onboarding (US-3); a car owner never sees onboarding again. The proxy already
 * rejects requests without an Identity cookie, and /auth/me catches an expired one.
 */
export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUserResponse | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);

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

      if (result.status === "unavailable") {
        setUnavailable(true);
        return;
      }

      const onboarding = pathname === ONBOARDING;

      if (!result.user.hasVehicle && !onboarding) {
        router.replace(ONBOARDING);
        return;
      }

      if (result.user.hasVehicle && onboarding) {
        router.replace("/garage");
        return;
      }

      setUnavailable(false);
      setUser(result.user);
    });

    return () => {
      active = false;
    };
  }, [router, pathname, attempt]);

  if (unavailable) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
        <div className="w-full max-w-md space-y-3">
          <p
            role="alert"
            className="rounded-control border border-alert/60 bg-alert/10 px-3 py-2 text-meta text-alert"
          >
            Can&apos;t check your session right now. The API may be starting up.
          </p>
          <button
            type="button"
            onClick={() => {
              setUnavailable(false);
              setAttempt((current) => current + 1);
            }}
            className="rounded-control border border-line px-4 py-2 text-meta text-ink"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bay p-6 text-ink">
        <p role="status" className="text-meta text-ink-muted">
          Checking your session…
        </p>
      </main>
    );
  }

  if (!user.hasVehicle) {
    return <div className="min-h-dvh bg-bay text-ink">{children}</div>;
  }

  return (
    <AppShell>
      <RouteFade>{children}</RouteFade>
    </AppShell>
  );
}
