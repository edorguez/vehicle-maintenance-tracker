"use client";

import { Canvas } from "@react-three/fiber";
import { Component, useState, type ReactNode } from "react";
import { CarScene } from "./car-scene";
import { isWebGLAvailable } from "./webgl";

function WebGLNotice() {
  return (
    <p className="p-6 text-meta text-ink-muted">
      The 3D view needs WebGL. Use the component list to explore and select parts.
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

export default function CarStage() {
  const [webglAvailable] = useState(isWebGLAvailable);

  if (!webglAvailable) {
    return <WebGLNotice />;
  }

  return (
    <StageErrorBoundary>
      <Canvas
        className="h-full w-full"
        dpr={[1, 2]}
        camera={{ position: [5.6, 3.2, 5.6], fov: 35, near: 0.1, far: 60 }}
      >
        <CarScene />
      </Canvas>
    </StageErrorBoundary>
  );
}
