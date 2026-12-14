import type { ReferenceProduct } from "./reference-menu";

// The numeric suffix of the historical menu ID is stable, even after filtering.
const illustrations = new Map<number, string>();
function assign(prefix: string, ids: number[]) {
  ids.forEach((id, n) => {
    if (id) illustrations.set(id, "/assets/brew/" + prefix + "-" + n + ".webp");
  });
}
assign(
  "plato",
  [37, 32, 33, 39, 44, 41, 47, 23, 51, 53, 54, 55, 61, 56, 62, 60],
);
assign("bar", [63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 0, 0, 8, 9]);
assign(
  "especial",
  [22, 24, 34, 35, 36, 38, 40, 42, 43, 45, 46, 48, 49, 50, 52, 59],
);
assign("casa", [57, 58, 0, 0, 10, 11, 12, 13, 14, 15, 16, 17, 0, 0, 20, 21]);
assign("picar", [1, 2, 3, 4, 5, 6, 7, 25, 26, 27, 28, 29, 30, 31, 18, 19]);
export function dishImage(p: ReferenceProduct) {
  return illustrations.get(Number(p.id.slice(-12)));
}
const demos: Record<string, string> = {
  "demo-golden": "bar-10",
  "demo-ipa": "bar-11",
  "demo-burger": "casa-3",
  "demo-double": "bar-14",
  "demo-fries": "casa-2",
  "demo-pizza": "plato-0",
  "demo-lemon": "bar-15",
  "demo-dessert": "plato-11",
};
export function demoImage(id: string) {
  return demos[id] ? "/assets/brew/" + demos[id] + ".webp" : null;
}
export function normalized(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
