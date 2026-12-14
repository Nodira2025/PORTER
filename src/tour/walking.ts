// Plan view of model.ts, in metres. Expand the furniture by the visitor's
// radius once so the camera itself can be swept as a point.
const radius = 0.235;
const epsilon = 1e-7;
type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
type Circle = { x: number; z: number; r: number };
const boxes: Box[] = [];
const circles: Circle[] = [];

function post(x: number, z: number, r: number) {
  circles.push({ x, z, r: radius + r });
}
function box(minX: number, maxX: number, minZ: number, maxZ: number) {
  boxes.push({ minX, maxX, minZ, maxZ });
  // Rounded corners let the visitor slide around the ends of tables and walls.
  for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) post(x, z, 0);
}

// Street bounds include the further starting point used on narrow screens.
box(-10.8, -10.25, -25.2, 17.5);
box(10.25, 10.8, -25.2, 17.5);
box(-10.8, 10.8, 17.44, 18);
post(-8.55, 2.4, 0.34);
post(7.43, 2.25, 0.34);
post(-8.34, 2.48, 0.07);
post(9, 2.48, 0.07);

// Side walls and street front, including the open leaves and handles.
box(-10.25, -6.42, -25.2, 0);
box(5.34, 10.25, -25.2, 0);
box(-6.6, 3.16, -0.38, 0.09);
box(4.55, 5.4, -0.38, 0.09);
box(3.05, 3.29, -0.89, -0.18);
box(4.42, 4.66, -0.89, -0.18);

// Bar, foot rails, barrel and stools. The wall-side aisle remains open.
box(-4.83, -0.31, -11.16, -3.51);
post(-1.375, -3.262, 0.382);
for (const z of [-5.39, -6.8, -8.26, -9.78]) post(0.01, z, 0.31);

// Individual seats allow walking into the gaps between tables.
box(4.63, 5.35, -13.6, -2.14);
for (let i = 0; i < 5; i++) {
  const z = -4.05 - i * 2.45;
  box(3.728, 4.632, z - 0.82, z + 0.82);
  for (const side of [-1, 1]) post(3.452, z + side * 0.452, 0.33);
}

// Raised stage, bookcase and the passage to the courtyard.
box(-6.42, -2.26, -15.32, -11.26);
box(-6.42, 0.68, -16.32, -15.73);
box(3.45, 5.35, -16.32, -15.79);
box(-6.42, 5.35, -25.55, -25.19);
for (const x of [-3.72, -0.68, 3.58]) {
  for (const z of [-18.289, -21.951]) {
    box(x - 0.452, x + 0.452, z - 0.971, z + 0.971);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) post(x + i * 0.786, z + j * 0.487, 0.29);
  }
}
post(-4.22, -23.21, 0.29);
post(-5.24, -18.02, 0.24);
post(4.394, -23.52, 0.27);
post(4.73, -18.24, 0.27);

// Stop IDs are shared with the guided tour. Along the tables the context
// remains the dining room, even when a visitor is level with the counter.
export function sectorAt(x: number, z: number) {
  if (z >= -0.2) return 0;
  if (z <= -16.1) return 4;
  if (x > 2.45) return 1;
  if (z <= -11.24) return 3;
  if (z <= -3.51 || (x < 0 && z < -2)) return 2;
  return 1;
}

// Automatic entry approaches the centre of the doorway in a straight
// line. Only take that route if the same walk is possible on foot.
export function approachDoor(x: number, z: number) {
  const porch = Math.min(2.5, Math.max(0.8, z));
  const destination = slideWalk(x, z, 3.85 - x, porch - z);
  if (Math.hypot(destination.x - 3.85, destination.z - porch) > 0.001)
    return null;
  return porch;
}

// Find the first contact over the *whole* displacement, even on slow frames.
// Re-sweep its tangential remainder so sliding into a second wall is safe.
export function slideWalk(x: number, z: number, dx: number, dz: number) {
  for (let pass = 0; pass < 5; pass++) {
    const length2 = dx * dx + dz * dz;
    if (length2 < epsilon * epsilon) break;
    let hit = 1,
      nx = 0,
      nz = 0;
    for (const { minX, maxX, minZ, maxZ } of boxes) {
      if (dx) {
        // An earlier move can end exactly on a face, rounded just inside.
        const distance = (dx > 0 ? minX - radius : maxX + radius) - x;
        const t = Math.abs(distance) < epsilon ? 0 : distance / dx;
        if (t >= 0 && t < hit && z + dz * t >= minZ && z + dz * t <= maxZ) {
          hit = t;
          nx = -Math.sign(dx);
          nz = 0;
        }
      }
      if (dz) {
        const distance = (dz > 0 ? minZ - radius : maxZ + radius) - z;
        const t = Math.abs(distance) < epsilon ? 0 : distance / dz;
        if (t >= 0 && t < hit && x + dx * t >= minX && x + dx * t <= maxX) {
          hit = t;
          nx = 0;
          nz = -Math.sign(dz);
        }
      }
    }
    for (const c of circles) {
      const u = x - c.x,
        v = z - c.z;
      const dot = u * dx + v * dz;
      if (dot >= 0) continue;
      const cross = u * dz - v * dx;
      const discriminant = length2 * c.r * c.r - cross * cross;
      if (discriminant <= 0) continue;
      const t = Math.max(0, (-dot - Math.sqrt(discriminant)) / length2);
      if (t < hit) {
        hit = t;
        nx = (u + t * dx) / c.r;
        nz = (v + t * dz) / c.r;
      }
    }
    // Keep the next sweep on the outer side of the contact plane.
    const advance =
      hit === 1 ? 1 : Math.max(0, hit - epsilon / Math.sqrt(length2));
    x += advance * dx;
    z += advance * dz;
    if (hit === 1) break;
    const normal = nx * dx + nz * dz;
    dx = (dx - normal * nx) * (1 - hit);
    dz = (dz - normal * nz) * (1 - hit);
  }
  return { x, z };
}
