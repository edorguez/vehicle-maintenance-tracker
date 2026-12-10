/** Idle rotation is a motion loop, so reduced motion stops it. */
export function autoRotateFor(hasInteracted: boolean, reducedMotion: boolean): boolean {
  return !hasInteracted && !reducedMotion;
}
