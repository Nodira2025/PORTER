import { describe, it, expect } from "vitest";
import { aisleX, stops, wrap } from "./stops";
import { dishImage, normalized } from "../brew-images";
import { referenceProducts } from "../reference-menu";

describe("Recorrido y carta de Porter", () => {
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
