/**
 * R3F throws when the renderer cannot be created, so check before mounting the
 * canvas and keep the component list usable without WebGL.
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return canvas.getContext("webgl2") !== null || canvas.getContext("webgl") !== null;
  } catch {
    return false;
  }
}
