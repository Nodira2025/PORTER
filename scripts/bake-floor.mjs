// Run with Node 24 and sharp (e.g. npm install --prefix .local/encoder sharp).
// Linear RGB irradiance. Pixel (0,0) faces the back left corner of the patio.
// With flipY=true use uv=((world.x+6.5)/12, -world.z/25.25), NoColorSpace.
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import * as T from "three";

const require = createRequire(import.meta.url);
const sharp = require(
  require.resolve("sharp", {
    paths: [
      process.cwd(),
      fileURLToPath(new URL("../.local/encoder/", import.meta.url)),
    ],
  }),
);
const width = 768,
  height = 1536,
  pixels = width * height;
const sx = width / 12,
  sz = height / 25.25;
const px = (x) => (x + 6.5) * sx - 0.5;
const py = (z) => (z + 25.25) * sz - 0.5;
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

// Build the same scene that ships to the browser. Only geometry is needed,
// but run the canvas drawing callbacks to preserve the seeded seat positions.
async function layout() {
  const hooks = registerHooks({
    resolve(spec, context, next) {
      return next(
        context.parentURL?.endsWith(".ts") && /^\.\/\w+$/.test(spec)
          ? spec + ".ts"
          : spec,
        context,
      );
    },
  });
  const { buildHouse } = await import("../src/tour/model.ts");
  hooks.deregister();
  const gradient = () => ({ addColorStop() {} });
  const context = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      getImageData: () => ({ data: [] }),
    },
    { get: (obj, key) => obj[key] ?? (() => {}) },
  );
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
  T.TextureLoader.prototype.loadAsync = async () => new T.Texture();
  const scene = new T.Scene();
  const house = buildHouse(scene);
  await house.ready;
  scene.updateMatrixWorld();
  return scene;
}
const scene = await layout();

// Convex shadow casters. Use the actual oriented bounds of the thin chair
// legs, circular profiles for stools, and short segments for footrest rings.
const solids = [];
function add(points) {
  const bounds = new T.Box3().setFromPoints(points);
  const { min, max } = bounds;
  if (
    max.y < 0.008 ||
    min.y > 1.15 ||
    min.z >= -0.1 ||
    max.z < -25.25 ||
    max.x < -6.5 ||
    min.x > 5.5
  )
    return;
  solids.push({ points, min, max });
}
function cylinder(x, y, z, r, h, mat = new T.Matrix4()) {
  const points = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    for (const top of [0, h])
      points.push(
        new T.Vector3(
          x + r * Math.cos(a),
          y + top,
          z + r * Math.sin(a),
        ).applyMatrix4(mat),
      );
  }
  add(points);
}
scene.traverse((mesh) => {
  if (!mesh.isInstancedMesh || mesh.material.transparent) return;
  const g = mesh.geometry;
  if (
    ![
      "BoxGeometry",
      "CylinderGeometry",
      "TorusGeometry",
      "LatheGeometry",
    ].includes(g.type)
  )
    return;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const mat = new T.Matrix4();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat);
    mat.premultiply(mesh.matrixWorld);
    const y = mat.elements[13],
      z = mat.elements[14];
    if (z > -0.1 || z < -25.25 || y > 3.5) continue;
    if (g.type === "TorusGeometry") {
      if (g.parameters.radius > 0.3) continue;
      const { radius: r, tube: t } = g.parameters;
      for (let j = 0; j < 14; j++) {
        const points = [];
        for (const n of [j, j + 1]) {
          const a = (n * Math.PI) / 7;
          for (const dr of [-t, t])
            for (const dy of [-t, t])
              points.push(
                new T.Vector3(
                  (r + dr) * Math.cos(a),
                  (r + dr) * Math.sin(a),
                  dy,
                ).applyMatrix4(mat),
              );
        }
        add(points);
      }
    } else if (
      (g.type === "CylinderGeometry" || g.type === "LatheGeometry") &&
      Math.abs(mat.elements[5]) > 0.01
    ) {
      if (y >= 1) continue;
      cylinder(0, min.y, 0, max.x, max.y - min.y, mat);
    } else if (g.type === "BoxGeometry") {
      const points = [];
      for (const u of [min.x, max.x])
        for (const v of [min.y, max.y])
          for (const w of [min.z, max.z])
            points.push(new T.Vector3(u, v, w).applyMatrix4(mat));
      add(points);
    }
  }
});
// The palm trunks are otherwise represented by textured planes.
for (const [x, z] of [
  [-4.22, -23.21],
  [-5.24, -18.02],
  [4.394, -23.52],
  [4.73, -18.24],
])
  cylinder(x, 0, z, 0.23, 2);

// A ray from a light through each corner of a convex object projects its
// silhouette onto the ground. Rasterize their union once per light sample.
const mask = new Uint8Array(pixels);
const left = new Float32Array(height),
  right = new Float32Array(height);
function side(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function project(s, lx, ly, lz, x0, x1, y0, y1) {
  const projected = s.points.map((p) => {
    const factor =
      ly === Infinity ? 0 : Math.max(0, p.y) / Math.max(0.04, ly - p.y);
    return {
      x: px(p.x + (p.x - lx) * factor),
      y: py(p.z + (p.z - lz) * factor),
    };
  });
  projected.sort((a, b) => a.x - b.x || a.y - b.y);
  const hull = [];
  function append(p, start) {
    while (hull.length >= start + 2 && side(hull.at(-2), hull.at(-1), p) <= 0)
      hull.pop();
    hull.push(p);
  }
  for (const p of projected) append(p, 0);
  const split = hull.length - 1;
  for (let j = projected.length - 2; j >= 0; j--) append(projected[j], split);
  let lo = y1,
    hi = y0;
  for (const p of hull) {
    lo = Math.min(lo, Math.ceil(p.y));
    hi = Math.max(hi, Math.ceil(p.y));
  }
  lo = Math.max(y0, lo);
  hi = Math.min(y1, hi);
  if (lo >= hi || projected[0].x > x1 || projected.at(-1).x < x0) return;
  left.fill(x1, lo, hi);
  right.fill(x0, lo, hi);
  for (let j = 1; j < hull.length; j++) {
    let a = hull[j - 1],
      b = hull[j];
    if (a.y > b.y) [a, b] = [b, a];
    const step = (b.x - a.x) / (b.y - a.y);
    for (let row = Math.max(lo, Math.ceil(a.y)); row < hi && row < b.y; row++) {
      const x = a.x + (row - a.y) * step;
      if (x < left[row]) left[row] = x;
      if (x > right[row]) right[row] = x;
    }
  }
  for (let row = lo; row < hi; row++) {
    const a = Math.max(x0, Math.ceil(left[row])),
      b = Math.min(x1, Math.ceil(right[row]));
    if (a < b) mask.fill(255, row * width + a, row * width + b);
  }
}
async function contact(maxY, blur) {
  mask.fill(0);
  for (const s of solids)
    if (s.min.y <= maxY) project(s, 0, Infinity, 0, 0, width, 0, height);
  return sharp(mask, { raw: { width, height, channels: 1 } })
    .blur(blur)
    .greyscale()
    .raw()
    .toBuffer();
}
const hard = await contact(0.06, 1.6),
  near = await contact(0.07, 8),
  covered = await contact(1.1, 9),
  wide = await contact(1.1, 19);
const rgb = new Float32Array(pixels * 3);
const amber = [1, 0.63, 0.27],
  gold = [1, 0.78, 0.48],
  honey = [1, 0.7, 0.38];
function lamp(x, y, z, color, power, spread, size = 0.23, samples = 11) {
  const range = spread * 2.2;
  const x0 = clamp(Math.floor(px(x - range)), 0, width),
    x1 = clamp(Math.ceil(px(x + range)), 0, width);
  const y0 = clamp(Math.floor(py(z - range)), 0, height),
    y1 = clamp(Math.ceil(py(z + range)), 0, height);
  const casters = solids.filter(
    ({ min, max }) =>
      min.x < x + range &&
      max.x > x - range &&
      min.z < z + range &&
      max.z > z - range &&
      min.y < y,
  );
  const coverage = new Uint8Array((x1 - x0) * (y1 - y0));
  for (let n = 0; n < samples; n++) {
    const angle = n * 2.3999632297,
      radius = size * Math.sqrt((n + 0.5) / samples);
    const lx = x + radius * Math.cos(angle),
      lz = z + radius * Math.sin(angle);
    mask.fill(0, y0 * width, y1 * width);
    for (const s of casters) project(s, lx, y, lz, x0, x1, y0, y1);
    let p = 0;
    for (let row = y0; row < y1; row++)
      for (let col = x0; col < x1; col++) {
        if (!mask[row * width + col]) coverage[p]++;
        p++;
      }
  }
  let p = 0;
  for (let row = y0; row < y1; row++) {
    const dz = (row - py(z)) / sz;
    for (let col = x0; col < x1; col++) {
      const dx = (col - px(x)) / sx;
      const d = (dx * dx + dz * dz) / (spread * spread);
      const energy =
        (power * Math.max(0, Math.exp(-d) - 0.008) * coverage[p++]) / samples;
      const k = (row * width + col) * 3;
      rgb[k] += energy * color[0];
      rgb[k + 1] += energy * color[1];
      rgb[k + 2] += energy * color[2];
    }
  }
}
// Staggered pools from the ceiling rails and pendants.
for (let i = 0; i < 5; i++) {
  const z = -4.05 - 2.45 * i;
  lamp(4.33, 2.48, z, amber, 0.77, 1.39, 0.2);
  lamp(
    1.82 + 0.19 * Math.cos(i * 2),
    3.47,
    z + 0.72,
    gold,
    0.46 + 0.09 * Math.cos(i * 2.8),
    1.25,
  );
}
for (const z of [-2.05, -5.07, -8.57, -11.55, -14.45])
  lamp(-0.38, 3.45, z, honey, 0.28, 1.68);
for (const z of [-2.4, -6.1, -9.5]) lamp(-5.21, 3.3, z, gold, 0.6, 1.95);
lamp(-2.82, 2.35, -3.1, honey, 0.74, 1.8);
lamp(3.83, 2.69, -1.3, gold, 0.65, 1.83);
lamp(3.88, 2, -0.01, [0.32, 0.58, 1], 0.39, 1.25);
lamp(2.56, 2.95, -14.9, amber, 0.49, 1.6);
lamp(-2.11, 2.9, -13.1, [1, 0.41, 0.27], 0.67, 2.07);
// A line of low, diffuse light just under the counter lip.
for (let i = 0; i < 11; i++)
  lamp(-0.36, 0.78, -4.76 - i * 0.536, [1, 0.69, 0.265], 0.31, 0.85, 0.13, 5);
for (const z of [-18.37, -21.77, -24.33])
  for (let j = 0; j < 9; j++) {
    const x = -5.945 + j * 1.322;
    lamp(
      x,
      2.9 + 0.032 * (x + 0.5) ** 2,
      z,
      honey,
      0.254 + 0.069 * Math.cos(j * 4 + z),
      1.58,
      0.14,
      7,
    );
  }

// Soft wall bounce, sky fill and neon spill. Contact occlusion attenuates
// reflected light even when a chair leg lies between several light sources.
const out = Buffer.alloc(pixels * 3);
for (let row = 0; row < height; row++)
  for (let col = 0; col < width; col++) {
    const x = (col + 0.5) / sx - 6.5,
      z = (row + 0.5) / sz - 25.25;
    const p = row * width + col;
    const courtyard = clamp((-z - 15.6) / 1.2, 0, 1);
    const edge = Math.min(
      x + 6.42,
      5.34 - x,
      z + 25.19,
      Math.hypot(z + 16.1, Math.max(0, 1.44 - Math.abs(x - 2.07))),
      Math.hypot(z, Math.max(0, 0.7 - Math.abs(x - 3.85))),
    );
    const ao =
      (1 - (0.74 * hard[p]) / 255) *
      (1 - (0.56 * near[p]) / 255) *
      (1 - (0.39 * covered[p]) / 255) *
      (1 - (0.3 * wide[p]) / 255) *
      (1 - 0.65 * Math.exp(-Math.max(0, edge) * 3.2));
    const warm = Math.exp(-((x + 1.42) ** 2 + (z + 15.53) ** 2) * 0.58);
    const pink = Math.exp(-((x + 0.52) ** 2 * 0.24 + (z + 24.5) ** 2 * 0.46));
    const cool = Math.exp(-((x - 0.56) ** 2 * 0.7 + (z + 24.95) ** 2));
    rgb[3 * p] += 0.14 - 0.012 * courtyard + 0.35 * warm + 0.46 * pink;
    rgb[3 * p + 1] += 0.095 + 0.023 * courtyard + 0.164 * warm + 0.178 * cool;
    rgb[3 * p + 2] +=
      0.059 + 0.069 * courtyard + 0.038 * warm + 0.118 * pink + 0.16 * cool;
    for (let i = 0; i < 3; i++) {
      const value = rgb[p * 3 + i] * ao;
      out[p * 3 + i] = Math.round(
        255 * (value < 0.8 ? value : 1 - 0.2 * Math.exp(-5 * (value - 0.8))),
      );
    }
  }
const dest = fileURLToPath(
  new URL("../public/assets/brew/iluminacion.webp", import.meta.url),
);
const info = await sharp(out, { raw: { width, height, channels: 3 } })
  .blur(0.46)
  .webp({ lossless: true })
  .toFile(dest);
console.log({ casters: solids.length, width, height, bytes: info.size });
