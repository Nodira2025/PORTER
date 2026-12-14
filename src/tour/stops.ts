// Coordinates in the model, with the street facing +Z. Stops follow the same aisle.
export const stops = [
  {
    name: "Frente",
    x: -2.1,
    z: 12.5,
    yaw: -0.18,
    pitch: 0.085,
    text: "Muñecas 749 · Barrio Norte",
    filter: "",
  },
  {
    name: "Salón",
    x: 3.12,
    z: -2.7,
    yaw: 0.44,
    pitch: -0.05,
    text: "Mesas largas, ladrillo y afiches de cerveza.",
    filter: "Burgers",
  },
  {
    name: "Barra",
    x: 1.95,
    z: -7.65,
    yaw: 1.51,
    pitch: 0.01,
    text: "Del otro lado de la barra, elegí tu trago.",
    filter: "Gin y coctelería",
  },
  {
    name: "Escenario",
    x: 2.12,
    z: -13.35,
    yaw: 1.52,
    pitch: -0.035,
    text: "El rincón de la música en vivo.",
    filter: "Para picar",
  },
  {
    name: "Patio",
    x: 1.55,
    z: -18.95,
    yaw: 0.16,
    pitch: 0.055,
    text: "Una mesa al aire libre bajo las guirnaldas.",
    filter: "Para compartir",
  },
];
// Always cross the two door openings, including direct jumps and mid-flight reversals.
const path = [
  ...stops,
  { x: 3.85, z: 3.7 },
  { x: 3.85, z: 0.02 },
  { x: 3.85, z: -1.25 },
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
