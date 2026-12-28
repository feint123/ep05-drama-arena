/**
 * FpsResponsiveCamera.js — Aspect-Preserving Responsive 3D Perspective Camera Helper
 * ----------------------------------------------------------------------------------
 * Keeps 3D hero subjects (doors, characters, tabletops) framed cleanly when switching
 * between PC landscape and mobile portrait viewports by adjusting camera FOV (instead
 * of stretching or squashing 3D geometry).
 */

/**
 * Computes an adapted vertical FOV (degrees) so horizontal framing stays usable on
 * narrow portrait screens without distorting 3D proportions.
 */
export function computeResponsiveFov({
  aspect = 16 / 9,
  baseFov = 50,
  refAspect = 16 / 9,
  minFov = 46,
  maxFov = 78,
  portraitBlend = 0.65,
} = {}) {
  const safeAspect = Math.max(0.35, Number(aspect) || 1);
  if (safeAspect >= refAspect) {
    return Math.max(minFov, Math.min(maxFov, baseFov));
  }
  const baseRad = (baseFov * Math.PI) / 180;
  const targetHorizFov = 2 * Math.atan(Math.tan(baseRad / 2) * refAspect);
  const fullVertRad = 2 * Math.atan(Math.tan(targetHorizFov / 2) / safeAspect);
  const fullVertDeg = (fullVertRad * 180) / Math.PI;
  const blended = baseFov + (fullVertDeg - baseFov) * portraitBlend;
  return Math.max(minFov, Math.min(maxFov, blended));
}

/**
 * Applies responsive aspect & FOV to a Three.js PerspectiveCamera.
 * Returns `{ aspect, fov, isPortrait }` for optional scene layout adjustments.
 */
export function applyResponsiveCamera(
  camera,
  width,
  height,
  { baseFov = 50, refAspect = 16 / 9, minFov = 46, maxFov = 78, portraitBlend = 0.65 } = {}
) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const aspect = w / h;
  const fov = computeResponsiveFov({ aspect, baseFov, refAspect, minFov, maxFov, portraitBlend });
  if (camera) {
    camera.aspect = aspect;
    camera.fov = fov;
    camera.updateProjectionMatrix?.();
  }
  return { aspect, fov, isPortrait: aspect < 0.95 };
}
