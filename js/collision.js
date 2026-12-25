/**
 * Geometry, math, and spatial collision helpers for Eclipse Anemometer.
 */

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function pointInCircle(px, py, cx, cy, radius) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= radius * radius;
}

export function normalizeAngle(rad) {
  let angle = rad % (Math.PI * 2);
  if (angle <= -Math.PI) angle += Math.PI * 2;
  if (angle > Math.PI) angle -= Math.PI * 2;
  return angle;
}

export function angleDiff(targetRad, currentRad) {
  return normalizeAngle(targetRad - currentRad);
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Estimates fractional coverage [0, 1] of a tower disk inside a circular shadow zone.
 */
export function circleCoverage(towerX, towerY, towerRadius, zoneX, zoneY, zoneRadius) {
  if (zoneRadius <= 0) return 0;
  const dist = distance(towerX, towerY, zoneX, zoneY);
  if (dist >= zoneRadius + towerRadius) return 0;
  if (dist <= zoneRadius - towerRadius) return 1;
  const span = Math.max(1, towerRadius * 2);
  return clamp((zoneRadius + towerRadius - dist) / span, 0, 1);
}
