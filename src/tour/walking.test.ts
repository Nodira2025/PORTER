import { describe, expect, it } from "vitest";
import { aisleX, stops } from "./stops";
import { approachDoor, sectorAt, slideWalk } from "./walking";

function walkRoute(...points: [number, number][]) {
  let [x, z] = points[0];
  for (const [toX, toZ] of points.slice(1)) {
    const next = slideWalk(x, z, toX - x, toZ - z);
    expect(next.x).toBeCloseTo(toX, 5);
    expect(next.z).toBeCloseTo(toZ, 5);
    x = next.x;
    z = next.z;
  }
}

describe("Caminata libre por Porter", () => {
  it("la entrada automática evita los árboles y las farolas de la vereda", () => {
    expect(approachDoor(-2.1, 17.1)).toBe(2.5);
    expect(approachDoor(-9.6, 2.4)).toBeNull();
    expect(approachDoor(9.8, 2.48)).toBeNull();
    expect(approachDoor(1, 0.33)).toBe(0.8);
    walkRoute([1, 0.33], [3.85, 0.8], [3.85, -1.18], [2.7, -2.45]);
  });
  it("permite tomar el control durante todo el camino guiado", () => {
    stops.forEach(({ x, z }, index) => expect(sectorAt(x, z)).toBe(index));
    for (let z = stops[0].z; z >= stops[4].z; z -= 0.025) {
      const toX = aisleX(z - 0.025);
      const next = slideWalk(aisleX(z), z, toX - aisleX(z), -0.025);
      expect(next.x).toBeCloseTo(toX, 6);
      expect(next.z).toBeCloseTo(z - 0.025, 6);
    }
  });

  it("cruza las dos puertas en ambos sentidos sin forzar la línea central", () => {
    const path: [number, number][] = [
      [-2.1, 17.1],
      [3.62, 2],
      [3.62, -1.6],
      [1.6, -2],
      [1.6, -20.1],
      [-5.7, -20.1],
      [-5.7, -24.2],
      [4.9, -24.2],
    ];
    walkRoute(...path);
    walkRoute(...path.reverse());
  });

  it("permite acercarse a ambos lados de la barra y a las mesas", () => {
    walkRoute(
      [1.2, -1.8],
      [-5.5, -1.8],
      [-5.5, -10.84],
      [-5.5, -1.8],
      [1.2, -1.8],
      [1.2, -5.2],
      [4.21, -5.2],
    );
    expect(sectorAt(-5.5, -6.5)).toBe(2);
    expect(sectorAt(4.21, -5.2)).toBe(1);
  });

  it("detiene el avance largo frente al mural, la barra, la tarima y el fondo", () => {
    expect(slideWalk(0, 12, 0, -80).z).toBeCloseTo(0.325);
    expect(slideWalk(-3, -2, 0, -80).z).toBeCloseTo(-3.275);
    expect(slideWalk(1.5, -13.35, -80, 0).x).toBeCloseTo(-2.025);
    expect(slideWalk(1.6, -11, 0, -80).z).toBeCloseTo(-24.955);
    expect(slideWalk(0, 4, 0, 80).z).toBeCloseTo(17.205);
  });

  it("respeta puertas, banquetas, mesas, barril y palmeras", () => {
    expect(slideWalk(3.85, -0.68, -6, 0).x).toBeGreaterThan(3.5);
    expect(slideWalk(2, -6.8, -6, 0).x).toBeGreaterThan(0.54);
    expect(slideWalk(2, -9.402, 5, 0).x).toBeLessThan(3);
    expect(slideWalk(4, -5.27, 0, 4).z).toBeLessThan(-5.09);
    expect(slideWalk(-1.375, -1.4, 0, -5).z).toBeGreaterThan(-2.65);
    expect(slideWalk(3.58, -20.1, 0, -5).z).toBeGreaterThan(-20.75);
    expect(slideWalk(4.394, -24.6, 0, 4).z).toBeLessThan(-24);
    expect(slideWalk(7.43, 7, 0, -8).z).toBeGreaterThan(2.82);
  });

  it("no atraviesa un muro si el paso anterior termina justo en el límite", () => {
    const atWall = slideWalk(0, 12.5, 0, 0.325 - 12.5);
    expect(slideWalk(atWall.x, atWall.z, 0, -2).z).toBeCloseTo(0.325);
  });

  it("desliza sobre las paredes y frena en la segunda pared de una esquina", () => {
    const sliding = slideWalk(-3, 2, 4, -5);
    expect(sliding.x).toBeCloseTo(1);
    expect(sliding.z).toBeCloseTo(0.325);
    const corner = slideWalk(1, -24.4, 12, -5);
    expect(corner.x).toBeCloseTo(5.105);
    expect(corner.z).toBeCloseTo(-24.955);
  });
});
