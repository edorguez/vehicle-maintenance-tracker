"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { signOut } from "@/features/auth/api";
import { useGarageStore } from "@/features/garage/store";
import { loadVehicle, updateOdometer, type VehicleResult, type VehicleState } from "@/features/vehicle/api";
import { Odometer } from "./odometer";

// Routes join the nav as their screens land (history, costs, paperwork, settings).
const NAV_ITEMS = [{ href: "/garage", label: "Garage" }];

/** DESIGN.md header: brand, nav, current mileage, Log service and sign-out. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [vehicle, setVehicle] = useState<VehicleState | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    loadVehicle().then((result) => {
      if (active) {
        setVehicle(result);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function saveOdometer(mileage: number): Promise<VehicleResult> {
    const result = await updateOdometer(mileage);

    if (result.ok) {
      setVehicle({ status: "found", vehicle: result.vehicle });
      // Health and the component panel read this mileage; refresh the route so
      // their server data (Task 16) recalculates with the new reading.
      router.refresh();
    }

    return result;
  }

  async function handleSignOut() {
    setPending(true);
    await signOut();

    // Clear user-scoped client state before the login screen can render.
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
          <ul className="flex items-center gap-1">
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
            disabled
            title="The service form arrives with the history screen"
            className="rounded-control bg-scan px-3 py-1.5 text-meta font-semibold text-bay disabled:cursor-not-allowed disabled:opacity-60"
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
        </div>
      </header>

      <main className="px-4 py-4 lg:px-6 lg:py-6">{children}</main>
    </div>
  );
}
