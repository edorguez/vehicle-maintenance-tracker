import { CAR_PARTS, type Vec3 } from "../car-parts";
import type { ComponentKey } from "../catalog";

/** DESIGN.md: selecting a part eases the camera to it. */
const FOCUS_DISTANCE = 4.2;

export type CameraPose = {
  position: Vec3;
  target: Vec3;
};

/**
 * The middle of every mesh in a part, used when a selection comes from the list
 * or the attention rail instead of a click on the model.
 */
export function partCenter(key: ComponentKey): Vec3 {
  const meshes = CAR_PARTS[key].meshes;
  const total = meshes.reduce<[number, number, number]>(
    (sum, mesh) => [
      sum[0] + mesh.position[0],
      sum[1] + mesh.position[1],
      sum[2] + mesh.position[2],
    ],
    [0, 0, 0],
  );

  return [total[0] / meshes.length, total[1] / meshes.length, total[2] / meshes.length];
}

/**
 * Keep the current viewing direction and settle at FOCUS_DISTANCE from the
 * part, so the camera glides towards the selection without swinging around
 * the car. A camera already on the target gets a fixed offset instead of a
 * NaN direction.
 */
export function focusPose(point: Vec3, camera: Vec3, target: Vec3): CameraPose {
  const direction: Vec3 = [
    camera[0] - target[0],
    camera[1] - target[1],
    camera[2] - target[2],
  ];
  const length = Math.hypot(...direction);
  const unit: Vec3 =
    length > 0.0001
      ? [direction[0] / length, direction[1] / length, direction[2] / length]
      : normalize([1, 0.8, 1]);

  return {
    position: [
      point[0] + unit[0] * FOCUS_DISTANCE,
      point[1] + unit[1] * FOCUS_DISTANCE,
      point[2] + unit[2] * FOCUS_DISTANCE,
    ],
    target: point,
  };
}

function normalize(vector: Vec3): Vec3 {
  const length = Math.hypot(...vector) || 1;

  return [vector[0] / length, vector[1] / length, vector[2] / length];
}
