"use client";

import { Canvas } from "@react-three/fiber";
import { CarScene } from "./car-scene";

export default function CarStage() {
  return (
    <Canvas
      className="h-full w-full"
      dpr={[1, 2]}
      camera={{ position: [5.6, 3.2, 5.6], fov: 35, near: 0.1, far: 60 }}
      fallback={
        <p className="p-6 text-meta text-ink-muted">
          The 3D view needs WebGL. The component list below has the same controls.
        </p>
      }
    >
      <CarScene />
    </Canvas>
  );
}
