import { describe, it, expect } from "vitest";
import { aisleX, stops, wrap, doorAngle, travelFraction } from "./stops";
import { relief } from "./surfaces";
import { dishImage, normalized } from "../brew-images";
import { referenceProducts } from "../reference-menu";

describe("Recorrido y carta de Porter", () => {
  it("abre las dos hojas antes del umbral y vuelve por la misma trayectoria", () => {
    const [front, hall] = stops;
    expect(doorAngle(front.z)).toBe(0);
    expect(doorAngle(1.25)).toBeGreaterThan(1.5);
    expect(doorAngle(hall.z)).toBe(doorAngle(1.25));
    let last = front.z;
    for (let frame = 0; frame <= 100; frame++) {
      const t = frame / 100;
      const f = travelFraction(front.z, hall.z, t);
      expect(f + travelFraction(hall.z, front.z, 1 - t)).toBeCloseTo(1);
      const z = front.z + (hall.z - front.z) * f;
      expect(z).toBeLessThanOrEqual(last);
      if (z > -1 && z < 1) expect(doorAngle(z)).toBeGreaterThan(1.5);
      last = z;
    }
    expect(last).toBeCloseTo(hall.z);
  });
  it("mantiene los límites de la textura al dar profundidad a la persiana", () => {
    const mesh = relief([100, 100], [5, 30, 70, 95], [2, 2], (u) => u * 0.02);
    const { uv, position } = mesh.attributes;
    expect(uv.getX(0)).toBeCloseTo(0.05);
    expect(uv.getY(0)).toBeCloseTo(0.7);
    expect(uv.getX(8)).toBeCloseTo(0.7);
    expect(uv.getY(8)).toBeCloseTo(0.05);
    expect(position.getZ(8)).toBeCloseTo(0.02);
    mesh.dispose();
  });
  it("la cámara pasa por el centro de ambas puertas y llega a cada parada", () => {
    for (const stop of stops) expect(aisleX(stop.z)).toBeCloseTo(stop.x);
    for (let z = -0.5; z <= 0.5; z += 0.05) expect(aisleX(z)).toBeCloseTo(3.85);
    for (let z = -16.45; z <= -15.55; z += 0.05)
      expect(Math.abs(aisleX(z) - 2.1)).toBeLessThan(0.15);
    expect(wrap(2 * Math.PI - 0.32)).toBeCloseTo(-0.32);
  });
  it("los enlaces de cada espacio apuntan a categorías existentes", () => {
    for (const { filter } of stops.slice(1))
      expect(referenceProducts.some((p) => p.category === filter)).toBe(true);
  });
  it("los productos históricos tienen ilustraciones diferentes sin autorizar ventas", () => {
    const images = referenceProducts.map(dishImage);
    expect(images.every((src) => src?.startsWith("/assets/brew/"))).toBe(true);
    expect(new Set(images).size).toBe(72);
    expect(referenceProducts.every((p) => p.price === null && !p.active)).toBe(
      true,
    );
    expect(normalized("  LIMÓN  ")).toBe("limon");
  });
});
