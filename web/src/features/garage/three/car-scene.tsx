"use client";

import { Edges, Grid, OrbitControls } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { ComponentHealthResponse } from "@/lib/api-client";
import { readToken } from "@/lib/design-tokens";
import { CAR_PARTS, type MeshShape, type PartMesh, type Vec3 } from "../car-parts";
import { statusesByKey, toneFor } from "../car-status";
import {
  componentKeys,
  findComponent,
  type ComponentKey,
  type ComponentGroup,
} from "../catalog";
import { useGarageStore } from "../store";
import type { StatusTone } from "../status";
import { emphasisFor, type PartEmphasis } from "./emphasis";
import { focusPose, partCenter } from "./focus";
import { pickComponentKey } from "./picking";
import { autoRotateFor } from "./reduced-motion";

const TONES: readonly StatusTone[] = ["good", "soon", "alert", "unknown"];
const EMPHASES: readonly PartEmphasis[] = ["active", "normal", "dim"];
const FOCUS_SECONDS = 0.7;

const partLook: Record<PartEmphasis, { emissiveIntensity: number; opacity: number }> = {
  active: { emissiveIntensity: 0.9, opacity: 0.9 },
  normal: { emissiveIntensity: 0.3, opacity: 0.62 },
  dim: { emissiveIntensity: 0.05, opacity: 0.18 },
};

const shellLook: Record<PartEmphasis, { emissiveIntensity: number; opacity: number }> = {
  active: { emissiveIntensity: 0.25, opacity: 0.2 },
  normal: { emissiveIntensity: 0.08, opacity: 0.12 },
  dim: { emissiveIntensity: 0.08, opacity: 0.04 },
};

type MaterialSet = {
  parts: Record<StatusTone, Record<PartEmphasis, THREE.MeshStandardMaterial>>;
  shells: Record<PartEmphasis, THREE.MeshStandardMaterial>;
};

function createPartMaterial(tone: StatusTone, emphasis: PartEmphasis): THREE.MeshStandardMaterial {
  const color = readToken(tone);
  const look = partLook[emphasis];

  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: look.emissiveIntensity,
    metalness: 0.25,
    roughness: 0.45,
    transparent: true,
    opacity: look.opacity,
    depthWrite: false,
  });
}

/** The body is a scan shell, so its emphasis is opacity rather than colour. */
function createShellMaterial(emphasis: PartEmphasis): THREE.MeshStandardMaterial {
  const look = shellLook[emphasis];

  return new THREE.MeshStandardMaterial({
    color: readToken("unknown"),
    emissive: readToken("scan"),
    emissiveIntensity: look.emissiveIntensity,
    metalness: 0.1,
    roughness: 0.3,
    transparent: true,
    opacity: look.opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Materials are built once per mount and reused by every mesh. */
function useMaterials(): MaterialSet {
  const materials = useMemo<MaterialSet>(() => {
    const parts = {} as Record<StatusTone, Record<PartEmphasis, THREE.MeshStandardMaterial>>;

    for (const tone of TONES) {
      parts[tone] = {} as Record<PartEmphasis, THREE.MeshStandardMaterial>;

      for (const emphasis of EMPHASES) {
        parts[tone][emphasis] = createPartMaterial(tone, emphasis);
      }
    }

    const shells = {} as Record<PartEmphasis, THREE.MeshStandardMaterial>;

    for (const emphasis of EMPHASES) {
      shells[emphasis] = createShellMaterial(emphasis);
    }

    return { parts, shells };
  }, []);

  useEffect(() => {
    return () => {
      for (const tone of TONES) {
        for (const emphasis of EMPHASES) materials.parts[tone][emphasis].dispose();
      }
      for (const emphasis of EMPHASES) materials.shells[emphasis].dispose();
    };
  }, [materials]);

  return materials;
}

function ProfileGeometry({ shape }: { shape: Extract<MeshShape, { kind: "profile" }> }) {
  const geometry = useMemo(() => {
    const outline = new THREE.Shape(
      shape.points.map(([x, y]) => new THREE.Vector2(x, y)),
    );

    return new THREE.ExtrudeGeometry(outline, {
      depth: shape.depth,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 2,
      curveSegments: 4,
    });
  }, [shape]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return <primitive object={geometry} attach="geometry" />;
}

function PartGeometry({ shape }: { shape: MeshShape }) {
  switch (shape.kind) {
    case "box":
      return <boxGeometry args={[...shape.size]} />;
    case "cylinder":
      return (
        <cylinderGeometry
          args={[shape.radius, shape.radius, shape.height, shape.segments ?? 16]}
        />
      );
    case "torus":
      return <torusGeometry args={[shape.radius, shape.tube, 12, 32]} />;
    case "sphere":
      return <sphereGeometry args={[shape.radius, 16, 16]} />;
    case "profile":
      return <ProfileGeometry shape={shape} />;
  }
}

function PartMeshView({
  mesh,
  material,
  edgeColor,
}: {
  mesh: PartMesh;
  material: THREE.Material;
  edgeColor: string;
}) {
  return (
    <mesh
      position={[...mesh.position]}
      rotation={mesh.rotation ? [...mesh.rotation] : undefined}
      material={material}
    >
      <PartGeometry shape={mesh.shape} />
      {mesh.shell ? (
        <Edges color={edgeColor} opacity={0.45} transparent scale={1.002} threshold={15} />
      ) : null}
    </mesh>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);

    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  return reducedMotion;
}

type OrbitLike = {
  target: THREE.Vector3;
  update: () => void;
};
type FocusRequest = {
  /** The selected key this click point belongs to. */
  key: ComponentKey;
  point: Vec3;
};

type CameraAnimation = {
  fromPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPosition: THREE.Vector3;
  toTarget: THREE.Vector3;
  elapsed: number;
  /** A later orbit or zoom cancels the glide instead of fighting it. */
  epoch: number;
};

/**
 * DESIGN.md: click eases the camera to the part (0.7 s). Reduced motion jumps
 * straight there. A selection from the list has no click point, so the part's
 * centre is used instead.
 */
function CameraFocus({
  selectedKey,
  point,
  reducedMotion,
  interaction,
}: {
  selectedKey: ComponentKey | null;
  point: Vec3 | null;
  reducedMotion: boolean;
  interaction: RefObject<number>;
}) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls) as OrbitLike | null;
  const animation = useRef<CameraAnimation | null>(null);

  useEffect(() => {
    if (selectedKey === null || controls === null) {
      return;
    }

    const target = point ?? partCenter(selectedKey);
    const pose = focusPose(
      target,
      [camera.position.x, camera.position.y, camera.position.z],
      [controls.target.x, controls.target.y, controls.target.z],
    );

    if (reducedMotion) {
      camera.position.set(...pose.position);
      controls.target.set(...pose.target);
      controls.update();
      animation.current = null;
      return;
    }

    animation.current = {
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPosition: new THREE.Vector3(...pose.position),
      toTarget: new THREE.Vector3(...pose.target),
      elapsed: 0,
      epoch: interaction.current,
    };
  }, [selectedKey, point, reducedMotion, camera, controls, interaction]);

  useFrame((_, delta) => {
    const move = animation.current;

    if (move === null || controls === null) {
      return;
    }

    if (move.epoch !== interaction.current) {
      animation.current = null;
      return;
    }

    move.elapsed = Math.min(FOCUS_SECONDS, move.elapsed + delta);
    const t = easeInOutCubic(move.elapsed / FOCUS_SECONDS);

    camera.position.lerpVectors(move.fromPosition, move.toPosition, t);
    controls.target.lerpVectors(move.fromTarget, move.toTarget, t);
    controls.update();

    if (move.elapsed >= FOCUS_SECONDS) {
      animation.current = null;
    }
  });

  return null;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function groupOf(key: ComponentKey): ComponentGroup {
  return findComponent(key).group;
}

export function CarScene({
  components,
}: {
  components: readonly ComponentHealthResponse[] | null;
}) {
  const materials = useMaterials();
  const hoveredKey = useGarageStore((state) => state.hoveredKey);
  const selectedKey = useGarageStore((state) => state.selectedKey);
  const mode = useGarageStore((state) => state.mode);
  const interacted = useGarageStore((state) => state.interacted);
  const select = useGarageStore((state) => state.select);
  const hover = useGarageStore((state) => state.hover);
  const interact = useGarageStore((state) => state.interact);
  const reducedMotion = usePrefersReducedMotion();
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const interaction = useRef(0);
  const autoRotate = autoRotateFor(interacted, reducedMotion);
  const highlightedKey = hoveredKey ?? selectedKey;
  const statuses = useMemo(() => statusesByKey(components), [components]);
  const focusPoint =
    focus !== null && focus.key === selectedKey ? focus.point : null;

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    const key = pickComponentKey(event.intersections);

    if (useGarageStore.getState().hoveredKey !== key) {
      hover(key);
    }
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    const key = pickComponentKey(event.intersections);

    if (key) {
      select(key);
      setFocus({ key, point: [event.point.x, event.point.y, event.point.z] });
    }
  };

  // R3F only delivers pointer events that hit something, so a backdrop keeps
  // hover clearing when the pointer moves off every part.
  const clearHoverIfEmpty = (event: ThreeEvent<PointerEvent>) => {
    if (pickComponentKey(event.intersections) === null) {
      hover(null);
    }
  };

  return (
    <>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 6, 3]} intensity={1.6} />
      <pointLight position={[-4, 3, -3]} intensity={18} distance={14} />

      <group onPointerMove={handlePointerMove} onClick={handleClick}>
        {componentKeys.map((key) => {
          const part = CAR_PARTS[key];
          const tone = toneFor(statuses[key]);
          const isBody = key === "body";
          const isHighlighted = highlightedKey === key;
          const emphasis = emphasisFor(groupOf(key), mode, isHighlighted);
          const material = isBody
            ? materials.shells[emphasis]
            : materials.parts[tone][emphasis];

          return (
            <group key={key} name={key} userData={{ componentKey: key }}>
              {part.meshes.map((mesh, index) => (
                <PartMeshView
                  key={`${key}-${index}`}
                  mesh={mesh}
                  material={material}
                  edgeColor={readToken("scan")}
                />
              ))}
            </group>
          );
        })}
      </group>

      <mesh onPointerMove={clearHoverIfEmpty}>
        <sphereGeometry args={[30, 16, 16]} />
        <meshBasicMaterial side={THREE.BackSide} transparent opacity={0} depthWrite={false} />
      </mesh>

      <Grid
        position={[0, 0.01, 0]}
        args={[20, 20]}
        cellSize={0.5}
        cellColor={readToken("line")}
        sectionSize={2.5}
        sectionColor={readToken("line")}
        fadeDistance={22}
        fadeStrength={1}
        infiniteGrid={false}
      />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={4}
        maxDistance={11}
        minPolarAngle={0.15}
        maxPolarAngle={1.45}
        target={[0, 0.7, 0]}
        autoRotate={autoRotate}
        autoRotateSpeed={0.4}
        onStart={() => {
          interact();
          interaction.current += 1;
        }}
      />

      <CameraFocus
        selectedKey={selectedKey}
        point={focusPoint}
        reducedMotion={reducedMotion}
        interaction={interaction}
      />
    </>
  );
}
