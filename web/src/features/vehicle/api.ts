import {
  createVehicle as createVehicleRequest,
  getVehicle as getVehicleRequest,
  updateOdometer as updateOdometerRequest,
  updateVehicle as updateVehicleRequest,
  type CreateVehicleRequest,
  type UpdateVehicleRequest,
  type VehicleResponse,
} from "@/lib/api-client";
import { readProblem, type AuthProblem } from "@/features/auth/problem";

export type VehicleResult =
  | { ok: true; vehicle: VehicleResponse }
  | { ok: false; status: number; problem: AuthProblem };

export type VehicleState =
  | { status: "found"; vehicle: VehicleResponse }
  | { status: "none" }
  | { status: "unavailable" };

const CREATE_FALLBACK = "Check the highlighted fields and try again.";
const UPDATE_FALLBACK = "The car details could not be saved. Try again.";
const ODOMETER_FALLBACK = "The odometer could not be saved. Try again.";

/** docs/api.md: POST /vehicle creates the account's one car and returns 409 if it exists. */
export async function createVehicle(input: CreateVehicleRequest): Promise<VehicleResult> {
  const { data, error, response } = await createVehicleRequest({ body: input });

  return data
    ? { ok: true, vehicle: data }
    : {
        ok: false,
        status: response?.status ?? 0,
        problem: readProblem(error, CREATE_FALLBACK),
      };
}

/** docs/api.md: PUT /vehicle updates make/model/year and the optional details. */
export async function updateVehicle(input: UpdateVehicleRequest): Promise<VehicleResult> {
  const { data, error, response } = await updateVehicleRequest({ body: input });

  return data
    ? { ok: true, vehicle: data }
    : {
        ok: false,
        status: response?.status ?? 0,
        problem: readProblem(error, UPDATE_FALLBACK),
      };
}

/** docs/api.md: PUT /vehicle/odometer replaces the reading; onboarding owns the floor. */
export async function updateOdometer(mileage: number): Promise<VehicleResult> {
  const { data, error, response } = await updateOdometerRequest({ body: { mileage } });

  return data
    ? { ok: true, vehicle: data }
    : {
        ok: false,
        status: response?.status ?? 0,
        problem: readProblem(error, ODOMETER_FALLBACK),
      };
}

/**
 * A 404 means the account has not onboarded yet, which is a state, not a failure.
 * Anything else (401, 5xx, network) must not be mistaken for "no car".
 */
export async function loadVehicle(): Promise<VehicleState> {
  const { data, response } = await getVehicleRequest();

  if (response?.status === 200 && data) {
    return { status: "found", vehicle: data };
  }

  return response?.status === 404 ? { status: "none" } : { status: "unavailable" };
}
