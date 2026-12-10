import type { ComponentKey } from "./catalog";

export type Vec3 = readonly [number, number, number];

export type MeshShape =
  | { kind: "box"; size: Vec3 }
  | { kind: "cylinder"; radius: number; height: number; segments?: number }
  | { kind: "torus"; radius: number; tube: number }
  | { kind: "sphere"; radius: number }
  | { kind: "profile"; points: readonly (readonly [number, number])[]; depth: number };

export type PartMesh = {
  shape: MeshShape;
  position: Vec3;
  rotation?: Vec3;
  /** Shells are translucent and edged; they never hide smaller parts. */
  shell?: boolean;
};

export type CarPart = {
  key: ComponentKey;
  meshes: readonly PartMesh[];
};

// The car is 4.4 long (front on +X), 1.8 wide and 1.4 tall, per DESIGN.md.
const FRONT_AXLE_X = 1.45;
const REAR_AXLE_X = -1.45;
const WHEEL_Z = 0.78;
const WHEEL_Y = 0.35;
const WHEEL_RADIUS = 0.35;

const wheelPositions: readonly Vec3[] = [
  [FRONT_AXLE_X, WHEEL_Y, WHEEL_Z],
  [FRONT_AXLE_X, WHEEL_Y, -WHEEL_Z],
  [REAR_AXLE_X, WHEEL_Y, WHEEL_Z],
  [REAR_AXLE_X, WHEEL_Y, -WHEEL_Z],
];

const axisAlongZ: Vec3 = [Math.PI / 2, 0, 0];

/** One group per catalog key; the scene renders straight from this map. */
export const CAR_PARTS: Record<ComponentKey, CarPart> = {
  body: {
    key: "body",
    meshes: [
      {
        // Side silhouette: rear deck, cabin, hood. Extruded across the width.
        shape: {
          kind: "profile",
          depth: 1.7,
          points: [
            [-2.2, 0.34],
            [-2.2, 0.72],
            [-1.75, 1.0],
            [-0.95, 1.32],
            [0.3, 1.3],
            [0.9, 0.84],
            [1.6, 0.8],
            [2.2, 0.62],
            [2.2, 0.34],
          ],
        },
        position: [0, 0, -0.85],
        shell: true,
      },
    ],
  },
  engine: {
    key: "engine",
    meshes: [
      { shape: { kind: "box", size: [0.7, 0.4, 0.9] }, position: [1.45, 0.62, 0] },
    ],
  },
  battery: {
    key: "battery",
    meshes: [
      { shape: { kind: "box", size: [0.35, 0.22, 0.45] }, position: [1.2, 0.68, 0.5] },
    ],
  },
  brakes: {
    key: "brakes",
    meshes: wheelPositions.flatMap(([x, y, z]) => [
      {
        shape: { kind: "cylinder" as const, radius: 0.22, height: 0.04 },
        position: [x, y, z > 0 ? z - 0.14 : z + 0.14] as Vec3,
        rotation: axisAlongZ,
      },
      {
        shape: { kind: "box" as const, size: [0.1, 0.2, 0.12] as Vec3 },
        position: [x + 0.16, y + 0.1, z > 0 ? z - 0.12 : z + 0.12] as Vec3,
      },
    ]),
  },
  tires: {
    key: "tires",
    meshes: wheelPositions.flatMap(([x, y, z]) => [
      {
        shape: { kind: "torus" as const, radius: WHEEL_RADIUS, tube: 0.12 },
        position: [x, y, z] as Vec3,
      },
      {
        shape: { kind: "cylinder" as const, radius: 0.2, height: 0.1, segments: 24 },
        position: [x, y, z] as Vec3,
        rotation: axisAlongZ,
      },
    ]),
  },
  suspension: {
    key: "suspension",
    meshes: wheelPositions.map(([x, , z]) => ({
      shape: { kind: "cylinder" as const, radius: 0.06, height: 0.3 },
      position: [x, 0.55, z > 0 ? z - 0.16 : z + 0.16] as Vec3,
    })),
  },
  steering: {
    key: "steering",
    meshes: [
      {
        shape: { kind: "torus", radius: 0.16, tube: 0.03 },
        position: [0.55, 1.15, -0.32],
        rotation: [0, Math.PI / 2, 0],
      },
      {
        shape: { kind: "cylinder", radius: 0.03, height: 0.32 },
        position: [0.78, 1.05, -0.32],
        rotation: [0, 0, Math.PI / 2],
      },
      {
        shape: { kind: "box", size: [0.12, 0.12, 1.3] },
        position: [1.52, 0.42, 0],
      },
    ],
  },
  transmission: {
    key: "transmission",
    meshes: [
      { shape: { kind: "box", size: [0.6, 0.4, 0.5] }, position: [0.55, 0.55, 0] },
    ],
  },
  exhaust: {
    key: "exhaust",
    meshes: [
      {
        shape: { kind: "cylinder", radius: 0.06, height: 2.2 },
        position: [0, 0.32, 0.35],
        rotation: [0, 0, Math.PI / 2],
      },
      {
        shape: { kind: "box", size: [0.5, 0.22, 0.3] },
        position: [-1.6, 0.34, 0.35],
      },
    ],
  },
  "engine-oil": {
    key: "engine-oil",
    meshes: [
      { shape: { kind: "box", size: [0.55, 0.16, 0.6] }, position: [1.35, 0.42, 0] },
    ],
  },
  coolant: {
    key: "coolant",
    meshes: [
      { shape: { kind: "box", size: [0.12, 0.38, 1.1] }, position: [2.05, 0.55, 0] },
    ],
  },
  "brake-fluid": {
    key: "brake-fluid",
    meshes: [
      {
        shape: { kind: "cylinder", radius: 0.12, height: 0.2 },
        position: [0.85, 0.72, 0.5],
      },
    ],
  },
  "transmission-fluid": {
    key: "transmission-fluid",
    meshes: [
      { shape: { kind: "box", size: [0.5, 0.14, 0.45] }, position: [0.55, 0.34, 0] },
    ],
  },
  "washer-fluid": {
    key: "washer-fluid",
    meshes: [
      {
        shape: { kind: "cylinder", radius: 0.12, height: 0.25 },
        position: [1.85, 0.55, -0.58],
      },
    ],
  },
  seats: {
    key: "seats",
    meshes: [
      { shape: { kind: "box", size: [0.45, 0.12, 0.45] }, position: [-0.25, 1.0, 0.35] },
      { shape: { kind: "box", size: [0.12, 0.45, 0.45] }, position: [-0.5, 1.2, 0.35] },
      { shape: { kind: "box", size: [0.45, 0.12, 0.45] }, position: [-0.25, 1.0, -0.35] },
      { shape: { kind: "box", size: [0.12, 0.45, 0.45] }, position: [-0.5, 1.2, -0.35] },
    ],
  },
  radio: {
    key: "radio",
    meshes: [
      { shape: { kind: "box", size: [0.15, 0.2, 0.6] }, position: [0.45, 1.05, 0] },
    ],
  },
};
