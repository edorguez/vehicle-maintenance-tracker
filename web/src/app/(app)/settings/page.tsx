"use client";

import { useQuery } from "@tanstack/react-query";
import { loadHealth } from "@/features/garage/health-api";
import { loadCatalog } from "@/features/history/api";
import { IntervalSettings } from "@/features/settings/interval-settings";
import { OdometerForm } from "@/features/settings/odometer-form";
import { VehicleDetailsForm } from "@/features/settings/vehicle-details-form";
import { loadVehicle } from "@/features/vehicle/api";
import { queryKeys } from "@/lib/query-keys";

/**
 * SPEC.md /settings: car details, vehicle notes and service intervals. Intervals
 * and the odometer read the same health and vehicle queries as /garage, so a
 * status changed here is already visible there.
 */
export default function SettingsPage() {
  const vehicleQuery = useQuery({ queryKey: queryKeys.vehicle, queryFn: loadVehicle });
  const healthQuery = useQuery({ queryKey: queryKeys.health, queryFn: loadHealth });
  const catalogQuery = useQuery({ queryKey: queryKeys.catalog, queryFn: loadCatalog });

  const vehicle = vehicleQuery.data ?? null;
  const health = healthQuery.data ?? null;
  const healthProblem = healthQuery.isError ? healthQuery.error.message : null;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-heading">Settings</h1>
        <p className="mt-1 text-meta text-ink-muted">
          Your car, its notes and the service intervals that drive every status.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section
          aria-labelledby="car-details-heading"
          className="rounded-panel border border-line bg-panel p-4"
        >
          <h2 id="car-details-heading" className="font-display text-title">
            Car details
          </h2>

          <div className="mt-3">
            {vehicle?.status === "found" ? (
              <VehicleDetailsForm vehicle={vehicle.vehicle} />
            ) : vehicleQuery.isPending ? (
              <p role="status" className="text-meta text-ink-muted">
                Loading car details…
              </p>
            ) : (
              <div role="alert" className="rounded-control border border-alert/60 bg-alert/10 p-3">
                <p className="text-meta text-alert">
                  The car details could not be loaded. Add your car or try again.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void vehicleQuery.refetch();
                  }}
                  className="mt-2 rounded-control border border-line px-3 py-1.5 text-meta text-ink"
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        </section>

        <section
          aria-labelledby="odometer-heading"
          className="rounded-panel border border-line bg-panel p-4"
        >
          <h2 id="odometer-heading" className="font-display text-title">
            Odometer
          </h2>

          <div className="mt-3">
            {vehicleQuery.isPending ? (
              <p role="status" className="text-meta text-ink-muted">
                Loading odometer…
              </p>
            ) : vehicle?.status === "found" ? (
              <OdometerForm currentMileage={Number(vehicle.vehicle.currentMileage)} />
            ) : (
              <p className="text-meta text-ink-muted">Odometer unavailable.</p>
            )}
          </div>
        </section>
      </div>

      <IntervalSettings
        health={health}
        catalog={catalogQuery.data ?? null}
        pending={healthQuery.isPending}
        problem={healthProblem}
        onRetry={() => {
          void healthQuery.refetch();
        }}
      />
    </div>
  );
}
