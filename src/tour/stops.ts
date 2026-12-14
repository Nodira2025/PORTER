// Coordinates in the model, with the street facing +Z. Stops follow the same aisle.
export const stops = [
  {
    name: "Frente",
    x: -2.1,
    z: 12.5,
    yaw: -0.12,
    pitch: 0.085,
    text: "Muñecas 749 · Barrio Norte",
    filter: "",
  },
  {
    name: "Salón",
    x: 2.7,
    z: -2.45,
    yaw: 0.32,
    pitch: -0.012,
    text: "Mesas largas, ladrillo y afiches de cerveza.",
    filter: "Burgers",
  },
  {
    name: "Barra",
    x: 1.68,
    z: -5.91,
    yaw: 1.1,
    pitch: 0.028,
    text: "Del otro lado de la barra, elegí tu trago.",
    filter: "Gin y coctelería",
  },
  {
    name: "Escenario",
    x: 0.32,
    z: -13.35,
    yaw: 1.53,
    pitch: -0.035,
    text: "El rincón de la música en vivo.",
    filter: "Para picar",
  },
  {
    name: "Patio",
    x: 1.41,
    z: -18.95,
    yaw: 0.294,
    pitch: 0.055,
    text: "Una mesa al aire libre bajo las guirnaldas.",
    filter: "Para compartir",
  },
];
// Always cross the two door openings, including direct jumps and mid-flight reversals.
const path = [
  ...stops,
  { x: 3.85, z: 2.25 },
  { x: 3.85, z: 0.02 },
  { x: 3.85, z: -1.25 },
  { x: 1.33, z: -11.4 },
  { x: 1.98, z: -15.26 },
  { x: 2.1, z: -16 },
].sort((a, b) => b.z - a.z);
export function aisleX(z: number) {
  const i = path.findIndex((v) => v.z <= z);
  if (i < 0) return path[path.length - 1].x;
  if (i === 0) return path[0].x;
  const a = path[i - 1],
    b = path[i],
    f = (z - a.z) / (b.z - a.z);
  return a.x + (b.x - a.x) * f * f * (3 - 2 * f);
}
export function wrap(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

// The last few metres through the doors take longer than crossing the road.
// Use the inverse path on exit, with the same speed at the threshold.
export function travelFraction(from: number, to: number, t: number) {
  const street = Math.max(from, to);
  const hall = Math.min(from, to);
  if (street > 6 && hall < 0 && hall > -6) {
    const progress = from > to ? t : 1 - t;
    const d = progress + 0.62 * progress * (1 - progress);
    const f = d * d * (3 - 2 * d);
    return from > to ? f : 1 - f;
  }
  return t * t * (3 - 2 * t);
}

export function doorAngle(z: number) {
  const t = Math.max(0, Math.min(1, (5.25 - z) / 4));
  return 1.53 * t * t * (3 - 2 * t);
}
