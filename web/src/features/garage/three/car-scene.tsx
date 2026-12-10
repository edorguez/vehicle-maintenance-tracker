"use client";

import { useGSAP } from "@gsap/react";
import { Edges, Grid, OrbitControls, type EdgesRef } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { gsap } from "gsap";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import type { ComponentHealthResponse } from "@/lib/api-client";
import { readToken } from "@/lib/design-tokens";
import { attachSkipOnInput, motionPresets, usePrefersReducedMotion } from "@/lib/motion";
import { CAR_PARTS, type MeshShape, type PartMesh, type Vec3 } from "../car-parts";
import { statusesByKey, toneFor } from "../car-status";
import {
  componentKeys,
  findComponent,
  type ComponentKey,
  type ComponentGroup,
} from "../catalog";
import { useGarageStore } from "../store";
import type { SavedChange } from "../service-saved";
import type { StatusTone } from "../status";
import { emphasisFor, type PartEmphasis } from "./emphasis";
import { entranceOrder, materializeDelay, sweepSchedule } from "./entrance";
import { focusPose, partCenter } from "./focus";
import { pickComponentKey } from "./picking";
import { autoRotateFor } from "./reduced-motion";
import { repairPulseKeys } from "./repair-pulse";

const TONES: readonly StatusTone[] = ["good", "soon", "alert", "unknown"];
const EMPHASES: readonly PartEmphasis[] = ["active", "normal", "dim"];
const FOCUS_SECONDS = 0.7;
/**
 * How small a part is before it has materialized. A part grows in place from
 * here to its full size, which reads as the car assembling itself.
 */
const PART_START_SCALE = 0.55;
/** Outline opacities: the shell is always outlined; a hovered part brightens. */
const EDGE_BASE_OPACITY = 0.45;
const EDGE_HIGHLIGHT_OPACITY = 0.9;
const NO_KEYS: ReadonlySet<ComponentKey> = new Set();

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

function PartEdges({
  color,
  highlighted,
}: {
  color: string;
  /** The body shell keeps its outline; a hovered or selected part grows one. */
  highlighted: boolean;
}) {
  const ref = useRef<EdgesRef>(null);
  const reducedMotion = usePrefersReducedMotion();

  // DESIGN.md Hover: the outline eases in with the emissive (0.15 s).
  useGSAP(
    () => {
      const material = ref.current?.material;

      if (!material) {
        return;
      }

      const target = highlighted ? EDGE_HIGHLIGHT_OPACITY : EDGE_BASE_OPACITY;

      if (reducedMotion) {
        material.opacity = target;
        return;
      }

      gsap.to(material, {
        opacity: target,
        duration: motionPresets.interaction.hover,
        ease: "power1.out",
        overwrite: true,
      });
    },
    { dependencies: [highlighted, reducedMotion] },
  );

  return (
    <Edges
      ref={ref}
      color={color}
      opacity={EDGE_BASE_OPACITY}
      transparent
      scale={1.002}
      threshold={15}
    />
  );
}

function PartMeshView({
  mesh,
  material,
  edgeColor,
  showEdges,
  highlighted,
}: {
  mesh: PartMesh;
  material: THREE.Material;
  edgeColor: string;
  showEdges: boolean;
  highlighted: boolean;
}) {
  return (
    <mesh
      position={[...mesh.position]}
      rotation={mesh.rotation ? [...mesh.rotation] : undefined}
      material={material}
    >
      <PartGeometry shape={mesh.shape} />
      {showEdges ? <PartEdges color={edgeColor} highlighted={highlighted} /> : null}
    </mesh>
  );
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

/**
 * The scale vectors of one part's meshes. GSAP tweens them, so a part grows in
 * place: its meshes keep their own positions instead of collapsing to the car's
 * origin the way scaling the whole group would.
 */
function partScales(scene: THREE.Scene, key: ComponentKey): THREE.Vector3[] {
  const group = scene.getObjectByName(key);

  return group ? group.children.map((child) => child.scale) : [];
}

type CarSceneProps = {
  components: readonly ComponentHealthResponse[] | null;
  /** DESIGN.md "Garage first load" runs once per session, so the page decides. */
  entrance: boolean;
  /** DESIGN.md "Service saved": parts whose colour eases from old tone to new. */
  savedChanges: readonly SavedChange[];
};

export function CarScene({ components, entrance, savedChanges }: CarSceneProps) {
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
  const playedModeFade = useRef(false);
  const autoRotate = autoRotateFor(interacted, reducedMotion);
  const highlightedKey = hoveredKey ?? selectedKey;
  const statuses = useMemo(() => statusesByKey(components), [components]);
  const focusPoint =
    focus !== null && focus.key === selectedKey ? focus.point : null;
  const scene = useThree((state) => state.scene);

  // DESIGN.md "Garage first load": parts materialize front to back and take
  // their status colour when the diagnostic sweep reaches them. `entering` is
  // false for a finished car, so nothing is greyed out after the entrance.
  const [entering, setEntering] = useState(entrance);
  const [swept, setSwept] = useState<ReadonlySet<ComponentKey>>(NO_KEYS);

  const needsRepairKeys = useMemo(
    () => repairPulseKeys(componentKeys, statuses),
    [statuses],
  );

  /**
   * DESIGN.md: Needs repair pulses slowly. One material per such part lets it
   * breathe on its own; reduced motion is a loop too, so it gets none at all.
   */
  const pulseMaterials = useMemo(() => {
    const byKey = new Map<ComponentKey, THREE.MeshStandardMaterial>();

    if (reducedMotion) {
      return byKey;
    }

    for (const key of needsRepairKeys) {
      byKey.set(key, createPartMaterial("alert", "normal"));
    }

    return byKey;
  }, [needsRepairKeys, reducedMotion]);

  useEffect(
    () => () => {
      for (const material of pulseMaterials.values()) {
        material.dispose();
      }
    },
    [pulseMaterials],
  );

  /**
   * DESIGN.md "Service saved": while a part eases red to green it uses its own
   * material, so only that part changes colour. The map empties when the tween
   * finishes and the part falls back to the pool material for its new tone.
   */
  const [heroMaterials, setHeroMaterials] = useState<
    ReadonlyMap<ComponentKey, THREE.MeshStandardMaterial>
  >(() => new Map());

  // The car assembles itself: the meshes of each part grow in place while the
  // sweep hands out the status colours. GSAP owns the numbers, so the scene
  // never re-renders per frame.
  useGSAP(
    () => {
      if (!entrance) {
        return;
      }

      let detach = () => {};

      /** The finished car: full size, every status colour, no lower-layer motion. */
      const finish = () => {
        detach();
        setSwept(new Set(componentKeys));
        setEntering(false);
      };

      const mm = gsap.matchMedia();

      // Reduced motion: the car is simply there, with no materialize and no sweep.
      mm.add("(prefers-reduced-motion: reduce)", finish);

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const { materialize, sweep } = motionPresets.garage;
        const order = entranceOrder(componentKeys);
        const timeline = gsap.timeline({ onComplete: finish });

        setEntering(true);
        setSwept(NO_KEYS);

        order.forEach((key, index) => {
          const scales = partScales(scene, key);

          if (scales.length === 0) {
            return;
          }

          timeline.fromTo(
            scales,
            { x: PART_START_SCALE, y: PART_START_SCALE, z: PART_START_SCALE },
            {
              x: 1,
              y: 1,
              z: 1,
              duration: materialize.part,
              ease: motionPresets.ease,
            },
            materializeDelay(index, order.length, materialize.spread),
          );
        });

        for (const step of sweepSchedule(componentKeys, sweep)) {
          timeline.call(
            () => setSwept((current) => new Set(current).add(step.key)),
            undefined,
            step.at,
          );
        }

        detach = attachSkipOnInput(() => timeline.progress(1));

        return () => detach();
      });
    },
    { dependencies: [entrance] },
  );

  // DESIGN.md allows exactly two loops: the idle rotation and this pulse.
  useGSAP(
    () => {
      if (pulseMaterials.size === 0) {
        return;
      }

      const { period, min, max } = motionPresets.garage.pulse;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          [...pulseMaterials.values()],
          { emissiveIntensity: min },
          {
            emissiveIntensity: max,
            duration: period / 2,
            ease: "sine.inOut",
            repeat: -1,
            yoyo: true,
          },
        );
      });
    },
    { dependencies: [pulseMaterials], revertOnUpdate: true },
  );

  // DESIGN.md Hover: the part's emissive and outline ease in (0.15 s). Only one
  // part is highlighted at a time, so the pool's active material for that tone
  // belongs to it alone and can be eased without touching any other part.
  useGSAP(
    () => {
      if (highlightedKey === null || highlightedKey === "body") {
        return;
      }

      const material = materials.parts[toneFor(statuses[highlightedKey])].active;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          material,
          {
            emissiveIntensity: partLook.normal.emissiveIntensity,
            opacity: partLook.normal.opacity,
          },
          {
            emissiveIntensity: partLook.active.emissiveIntensity,
            opacity: partLook.active.opacity,
            duration: motionPresets.interaction.hover,
            ease: "power1.out",
            overwrite: true,
          },
        );
      });

      // Reduced motion: the part is highlighted at once, with no ease.
      mm.add("(prefers-reduced-motion: reduce)", () => {
        material.emissiveIntensity = partLook.active.emissiveIntensity;
        material.opacity = partLook.active.opacity;
      });
    },
    { dependencies: [highlightedKey], revertOnUpdate: true },
  );

  // DESIGN.md "Parts ↔ Fluids": non-relevant meshes fade out and the in-mode
  // meshes fade in over the pill's 0.4 s. The pool's normal/dim materials are
  // shared by every part in that emphasis, so two crossfades cover the car.
  useGSAP(
    () => {
      if (!playedModeFade.current) {
        playedModeFade.current = true;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        for (const tone of TONES) {
          // Everything in the current mode rises to "normal"; everything else
          // falls to "dim", whichever mode the user switched to.
          gsap.fromTo(
            materials.parts[tone].normal,
            { emissiveIntensity: partLook.dim.emissiveIntensity, opacity: partLook.dim.opacity },
            {
              emissiveIntensity: partLook.normal.emissiveIntensity,
              opacity: partLook.normal.opacity,
              duration: motionPresets.interaction.pill,
              ease: motionPresets.ease,
              overwrite: true,
            },
          );
          gsap.fromTo(
            materials.parts[tone].dim,
            { emissiveIntensity: partLook.normal.emissiveIntensity, opacity: partLook.normal.opacity },
            {
              emissiveIntensity: partLook.dim.emissiveIntensity,
              opacity: partLook.dim.opacity,
              duration: motionPresets.interaction.pill,
              ease: motionPresets.ease,
              overwrite: true,
            },
          );
        }
      });
    },
    { dependencies: [mode], revertOnUpdate: true },
  );

  // DESIGN.md "Service saved": a healed part tweens its own colour from the old
  // red tone to the new one while the scan line replays over the stage.
  useGSAP(
    () => {
      const healed = savedChanges.filter((change) => change.healed);

      if (healed.length === 0) {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const made = new Map<ComponentKey, THREE.MeshStandardMaterial>();
        let disposed = false;

        const dispose = () => {
          if (disposed) {
            return;
          }

          disposed = true;

          for (const material of made.values()) {
            material.dispose();
          }
        };

        for (const change of healed) {
          made.set(change.key, createPartMaterial(change.fromTone, "active"));
        }

        setHeroMaterials(made);

        const timeline = gsap.timeline({
          onComplete: () => {
            setHeroMaterials(new Map());
            dispose();
          },
        });

        for (const change of healed) {
          const material = made.get(change.key);

          if (material === undefined) {
            continue;
          }

          const to = new THREE.Color(readToken(change.toTone));

          timeline.to(
            material.color,
            {
              r: to.r,
              g: to.g,
              b: to.b,
              duration: motionPresets.serviceSaved.color,
              ease: motionPresets.ease,
            },
            0,
          );
          timeline.to(
            material.emissive,
            {
              r: to.r,
              g: to.g,
              b: to.b,
              duration: motionPresets.serviceSaved.color,
              ease: motionPresets.ease,
            },
            0,
          );
        }

        return dispose;
      });
    },
    { dependencies: [savedChanges], revertOnUpdate: true },
  );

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
          const isBody = key === "body";
          const isHighlighted = highlightedKey === key;
          const emphasis = emphasisFor(groupOf(key), mode, isHighlighted);
          // The sweep colours a part in its turn; before that it is the same
          // neutral tone as No data, so the finished car is read left to right.
          const sweptNow = !entering || swept.has(key);
          const tone = sweptNow ? toneFor(statuses[key]) : "unknown";
          const pulse = sweptNow && emphasis === "normal" ? pulseMaterials.get(key) : undefined;
          // A healed part keeps its temporary material for the moment, even
          // while it is the selected one, so the colour tween is visible.
          const hero = sweptNow ? heroMaterials.get(key) : undefined;
          const material = isBody
            ? materials.shells[emphasis]
            : (hero ?? pulse ?? materials.parts[tone][emphasis]);

          return (
            <group key={key} name={key} userData={{ componentKey: key }}>
              {part.meshes.map((mesh, index) => (
                <PartMeshView
                  key={`${key}-${index}`}
                  mesh={mesh}
                  material={material}
                  edgeColor={readToken("scan")}
                  showEdges={mesh.shell === true || isHighlighted}
                  highlighted={isHighlighted}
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
