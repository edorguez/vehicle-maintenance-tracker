"use client";

import { Canvas } from "@react-three/fiber";
import { Component, useState, type ReactNode } from "react";
import type { ComponentHealthResponse } from "@/lib/api-client";
import type { SavedChange } from "../service-saved";
import { CarScene } from "./car-scene";
import { isWebGLAvailable } from "./webgl";

function WebGLNotice() {
  return (
    <p className="p-6 text-meta text-ink-muted">
      The 3D view needs WebGL. Use the component list to explore parts; selecting one
      opens its status and history.
    </p>
  );
}

type StageErrorBoundaryProps = { children: ReactNode };
type StageErrorBoundaryState = { failed: boolean };

/** R3F reports a failed renderer by throwing, so catch it at the stage. */
class StageErrorBoundary extends Component<StageErrorBoundaryProps, StageErrorBoundaryState> {
  state: StageErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): StageErrorBoundaryState {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <WebGLNotice /> : this.props.children;
  }
}

type CarStageProps = {
  /** Live GET /vehicle/health components; null until the panel's query resolves. */
  components: readonly ComponentHealthResponse[] | null;
  /** DESIGN.md "Garage first load"; the page owns the once-per-session decision. */
  entrance: boolean;
  /** DESIGN.md "Service saved": the parts that just changed, for the colour tween. */
  savedChanges: readonly SavedChange[];
};

export default function CarStage({ components, entrance, savedChanges }: CarStageProps) {
  const [webglAvailable] = useState(isWebGLAvailable);

  if (!webglAvailable) {
    return <WebGLNotice />;
  }

  return (
    <StageErrorBoundary>
      <Canvas
        aria-hidden="true"
        className="h-full w-full"
        dpr={[1, 2]}
        camera={{ position: [5.6, 3.2, 5.6], fov: 35, near: 0.1, far: 60 }}
      >
        <CarScene components={components} entrance={entrance} savedChanges={savedChanges} />
      </Canvas>
    </StageErrorBoundary>
  );
}
