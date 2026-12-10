"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { signOut } from "@/features/auth/api";
import { useGarageStore } from "@/features/garage/store";
import { LogServiceForm } from "@/features/history/log-service-form";
import { loadVehicle, updateOdometer, type VehicleResult } from "@/features/vehicle/api";
import { queryKeys } from "@/lib/query-keys";
import { Odometer } from "./odometer";

const NAV_ITEMS = [
  { href: "/garage", label: "Garage" },
  { href: "/history", label: "History" },
  { href: "/costs", label: "Costs" },
  { href: "/paperwork", label: "Paperwork" },
  { href: "/settings", label: "Settings" },
];

/** DESIGN.md header: brand, nav, current mileage, Log service and sign-out. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [logging, setLogging] = useState(false);
  const logTriggerRef = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const vehicleQuery = useQuery({ queryKey: queryKeys.vehicle, queryFn: loadVehicle });
  const vehicle = vehicleQuery.data ?? null;

  async function saveOdometer(mileage: number): Promise<VehicleResult> {
    const result = await updateOdometer(mileage);

    if (result.ok) {
      queryClient.setQueryData(queryKeys.vehicle, {
        status: "found",
        vehicle: result.vehicle,
      });
      // Statuses derive from the mileage; health recalculates when it lands.
      void queryClient.invalidateQueries({ queryKey: queryKeys.health });
    }

    return result;
  }

  async function handleSignOut() {
    setPending(true);
    setSignOutError(null);

    const signedOut = await signOut();
    setPending(false);

    if (!signedOut) {
      setSignOutError("Could not sign out. Check your connection and try again.");
      return;
    }

    // Clear every user-scoped cache before the login screen can render.
    queryClient.clear();
    useGarageStore.setState({ selectedKey: null, hoveredKey: null });

    // Navigating to /login discards the signed-in tree; refreshing the current
    // route here would re-fetch /garage after the cookie is gone and log a 404.
    router.replace("/login");
  }

  return (
    <div className="min-h-dvh bg-bay text-ink">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-4 py-3 lg:px-6">
        <Link href="/garage" className="font-display text-title">
          Vehicle Maintenance Tracker
        </Link>

        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const current = pathname === item.href;

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={`rounded-control px-3 py-1.5 text-meta ${
                      current
                        ? "bg-panel text-ink"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-4">
          {vehicle?.status === "found" ? (
            <Odometer
              mileage={Number(vehicle.vehicle.currentMileage)}
              onSave={saveOdometer}
            />
          ) : null}

          <button
            type="button"
            ref={logTriggerRef}
            onClick={() => setLogging(true)}
            className="rounded-control bg-scan px-3 py-1.5 text-meta font-semibold text-bay"
          >
            Log service
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={pending}
            className="rounded-control border border-line px-3 py-1.5 text-meta text-ink disabled:opacity-60"
          >
            Sign out
          </button>

          {signOutError ? (
            <p role="alert" className="text-meta text-alert">
              {signOutError}
            </p>
          ) : null}
        </div>
      </header>

      <main className="px-4 py-4 lg:px-6 lg:py-6">{children}</main>

      <LogServiceForm
        open={logging}
        onOpenChange={setLogging}
        triggerRef={logTriggerRef}
        defaultMileage={
          vehicle?.status === "found" ? Number(vehicle.vehicle.currentMileage) : undefined
        }
      />
    </div>
  );
}
