/** Orthographic camera. Floor axes point out towards the two visible faces.
 * Each face gets a local coordinate system so ports, keys and lights turn
 * with the hardware when the viewer changes the camera angle. */
export const DEFAULT_PITCH = 30;
export const radians = (angle: number) => angle * Math.PI / 180;
const round = (n: number) => Math.round(n * 1000) / 1000;

export function camera(yaw: number, pitch: number) {
  // SVG attributes must serialize identically in Node and browser engines.
  const c = round(Math.cos(radians(yaw)));
  const s = round(Math.sin(radians(yaw)));
  const p = round(Math.sin(radians(pitch)));
  const up = round(Math.cos(radians(pitch)));

  const point = (x: number, y: number, z: number) =>
    [round(x * c - y * s), round((x * s + y * c) * p - z * up)].join(",");
  const top = (z: number) => `matrix(${s} ${-c * p} ${c} ${s * p} 0 ${-z * up})`;
  // Vertical faces have their origin on the bottom edge, with negative Y above it.
  const front = (x: number, z: number, tilt = 0) =>
    `matrix(${s} ${-c * p} ${tilt * c} ${up + tilt * s * p} ${point(x, 0, z)})`;
  const side = (y: number, z: number) =>
    `matrix(${c} ${s * p} 0 ${up} ${point(0, y, z)})`;
  return { point, top, front, side, p, up };
}
export type Camera = ReturnType<typeof camera>;

/** Rotate the floor plan about its centre. Source coordinates are a
 * projection at the default elevation, so undo that projection first. */
export function floorProjection(yaw: number, pitch: number) {
  const c = Math.cos(radians(yaw));
  const s = Math.sin(radians(yaw));
  const p = Math.sin(radians(pitch));
  const base = Math.sin(radians(DEFAULT_PITCH));
  return (x: number, y: number) => ({
    x: round(c * x - s * y / base),
    y: round((s * x + c * y / base) * p),
  });
}
