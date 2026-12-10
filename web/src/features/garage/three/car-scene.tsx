"use client";

import { Edges, Grid, OrbitControls } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { readToken } from "@/lib/design-tokens";
import { CAR_PARTS, type MeshShape, type PartMesh } from "../car-parts";
import {
  componentKeys,
  findComponent,
  statusTone,
  type ComponentKey,
  type StatusTone,
} from "../catalog";
import { useGarageStore } from "../store";
import { pickComponentKey } from "./picking";
import { autoRotateFor } from "./reduced-motion";

type MaterialSet = {
  base: Record<StatusTone, THREE.MeshStandardMaterial>;
  active: Record<StatusTone, THREE.MeshStandardMaterial>;
  shell: THREE.MeshStandardMaterial;
  activeShell: THREE.MeshStandardMaterial;
};

function createMaterial(tone: StatusTone, active: boolean): THREE.MeshStandardMaterial {
  const color = readToken(tone);

  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: active ? 0.9 : 0.3,
    metalness: 0.25,
    roughness: 0.45,
    transparent: true,
    opacity: active ? 0.9 : 0.62,
    depthWrite: false,
  });
}

/** Materials are built once per mount and reused by every mesh. */
function useMaterials(): MaterialSet {
  const materials = useMemo<MaterialSet>(() => {
    const tones: readonly StatusTone[] = ["good", "soon", "alert", "unknown"];
    const base = {} as Record<StatusTone, THREE.MeshStandardMaterial>;
    const active = {} as Record<StatusTone, THREE.MeshStandardMaterial>;

    for (const tone of tones) {
      base[tone] = createMaterial(tone, false);
      active[tone] = createMaterial(tone, true);
    }

    const shell = new THREE.MeshStandardMaterial({
      color: readToken("unknown"),
      emissive: readToken("scan"),
      emissiveIntensity: 0.08,
      metalness: 0.1,
      roughness: 0.3,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const activeShell = shell.clone();
    activeShell.emissiveIntensity = 0.25;
    activeShell.opacity = 0.2;

    return {
      base,
      active,
      shell,
      activeShell,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const material of Object.values(materials.base)) material.dispose();
      for (const material of Object.values(materials.active)) material.dispose();
      materials.shell.dispose();
      materials.activeShell.dispose();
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

function componentTone(key: ComponentKey): StatusTone {
  return statusTone(findComponent(key).status);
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

export function CarScene() {
  const materials = useMaterials();
  const hoveredKey = useGarageStore((state) => state.hoveredKey);
  const selectedKey = useGarageStore((state) => state.selectedKey);
  const select = useGarageStore((state) => state.select);
  const hover = useGarageStore((state) => state.hover);
  const reducedMotion = usePrefersReducedMotion();
  const [hasInteracted, setHasInteracted] = useState(false);
  const autoRotate = autoRotateFor(hasInteracted, reducedMotion);
  const highlightedKey = hoveredKey ?? selectedKey;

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
          const tone = componentTone(key);
          const isBody = key === "body";
          const isHighlighted = highlightedKey === key;
          const material = isBody
            ? isHighlighted
              ? materials.activeShell
              : materials.shell
            : isHighlighted
              ? materials.active[tone]
              : materials.base[tone];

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
        onStart={() => setHasInteracted(true)}
      />
    </>
  );
}
