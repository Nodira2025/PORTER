import { houseFinish, relief } from "./surfaces";
import { doorAngle } from "./stops";
import * as T from "three";

// Architectural interpretation. Units are nominal metres, not survey data.
export function buildHouse(scene: T.Scene) {
  const loader = new T.TextureLoader();
  const maps: T.Texture[] = [];
  const materials = new Set<T.Material>();
  const loaded: Promise<unknown>[] = [];
  let seed = 3511;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function surface(map: T.Texture) {
    maps.push(map);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  function photo(file: string, u = 1, v = 1) {
    const map = surface(new T.Texture());
    loaded.push(
      loader.loadAsync("/assets/" + file).then((texture) => {
        map.image = texture.image;
        map.needsUpdate = true;
      }),
    );
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(u, v);
    map.anisotropy = 4;
    return map;
  }
  function art(
    w: number,
    h: number,
    paint: (c: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext("2d")!);
    return surface(new T.CanvasTexture(canvas));
  }

  const lit = (color: string, map?: T.Texture) =>
    new T.MeshBasicMaterial({ color, map: map ?? null });
  const brew = (name: string, u = 1, v = 1) =>
    photo("brew/" + name + ".webp", u, v);
  const front = brew("fachada"),
    shelf = brew("licores"),
    env = brew("reflejos");
  const lightMap = brew("iluminacion");
  lightMap.colorSpace = T.NoColorSpace;
  lightMap.wrapS = lightMap.wrapT = T.ClampToEdgeWrapping;
  const finish = houseFinish(env, shelf, front, lightMap);
  const iron = finish("#242423", undefined, 0.082, 3, true),
    dark = finish("#111113"),
    brass = finish("#d59b58", undefined, 0.95, 1.5, true),
    steel = finish("#91908c", undefined, 0.9, 1.1, true),
    woodMap = brew("superficie-3"),
    wood = finish("#ebcfb2", woodMap, 0.26, 2.6),
    walnut = finish("#b7917a", brew("wall-1"), 0.09, 3.4),
    timber = finish("#e4b99d", woodMap, 0.34, 2.82),
    brick = finish("#d9bbaa", brew("wall-0", 5, 1.35)),
    plaster = finish("#395249", brew("wall-2")),
    pearl = lit("#fff4ce"),
    amber = lit("#ffb353");
  const cube = new T.BoxGeometry(),
    grid = new T.PlaneGeometry(1, 1, 32, 32),
    cyl = new T.CylinderGeometry(1, 1, 1, 16),
    pin = new T.CylinderGeometry(1, 1, 1, 8),
    quad = new T.PlaneGeometry(),
    slab = new T.BoxGeometry(1, 1, 1, 10, 2, 10),
    sphere = new T.SphereGeometry(1, 8, 6);
  // Batch repeated fittings and furniture, even when their dimensions differ.
  const batches = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>();
  const dummy = new T.Object3D();
  function add(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz, "YXZ");
    dummy.updateMatrix();
    if (!batches.has(m)) batches.set(m, new Map());
    const byShape = batches.get(m)!;
    if (!byShape.has(g)) byShape.set(g, []);
    byShape.get(g)!.push(dummy.matrix.clone());
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    add(cube, m, x, y, z, w, h, d, ry, rz, rx);
  }
  function tube(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    rz = 0,
    rx = 0,
  ) {
    add(r < 0.04 ? pin : cyl, m, x, y, z, r, h, r, 0, rz, rx);
  }
  const pi = Math.PI;
  function panel(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry = 0,
    rx = 0,
  ) {
    add(quad, m, x, y, z, w, h, 1, ry, 0, rx);
  }
  function radial(col: string, mid: string) {
    return art(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, col);
      g.addColorStop(0.28, mid);
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
  }
  const glowMap = radial("#ffffffff", "#ffffff5c");
  const bloom = new T.ShaderMaterial({
    uniforms: { glow: { value: glowMap } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p=uv;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform sampler2D glow;
      void main(){
        float alpha=texture2D(glow,p).a;
        gl_FragColor=vec4(1.,.68,.32,alpha*(.19+alpha*.33));
      }`,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const shade = new T.MeshBasicMaterial({
    map: radial("#000000da", "#00000099"),
    transparent: true,
    depthWrite: false,
  });
  const pool = new T.MeshBasicMaterial({
    map: glowMap,
    color: "#ff993f",
    transparent: true,
    opacity: 0.14,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  function halo(x: number, y: number, z: number, s: number) {
    panel(bloom, x, y, z, s, s);
  }
  function shadow(x: number, z: number, w: number, d: number, y = 0.008) {
    panel(shade, x, y, z, w, d, 0, -pi / 2);
  }

  function lathe(points: number[][]) {
    return new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      22,
    );
  }
  function floor(
    m: T.Material,
    x: number,
    z: number,
    w: number,
    d: number,
    y = 0,
  ) {
    add(grid, m, x, y, z, w, d, 1, 0, 0, -pi / 2);
  }
  const sky = lit(
    "#ffffff",
    art(1536, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#030519");
      g.addColorStop(0.46, "#243763");
      g.addColorStop(0.51, "#927979");
      g.addColorStop(1, "#161827");
      c.fillStyle = g;
      c.fillRect(0, 0, 1536, 512);
      for (let n = 0; n < 2100; n++) {
        const x = random() * 1536,
          y = 80 + random() * 153;
        const r = 0.12 + random() ** 7 * 0.84;
        c.fillStyle = "rgba(218,225,255," + (0.12 + random() * 0.56) + ")";
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
    }),
  );
  sky.side = T.BackSide;
  sky.fog = false;
  add(new T.SphereGeometry(1, 36, 24), sky, 0, 0, 0, 62, 62, 62);

  // Pavement and the surrounding block at dusk.
  floor(
    finish("#d6ccce", brew("superficie-0", 10, 4), 0.23, 3.1),
    0,
    13.5,
    52,
    22,
    -0.14,
  );
  const tile = finish("#d7ccc8", brew("superficie-1", 15, 1), 0.15, 3.8);
  for (const z of [1.51, 18.8]) {
    floor(tile, 0, z, 52, 3.04);
    box(iron, 0, -0.087, z, 52, 0.168, 3.04);
    const curb = z === 1.51 ? 3 : 17.3;
    box(finish("#ccc5bc"), 0, -0.067, curb, 52, 0.142, 0.14);
    shadow(0, curb + (z === 1.51 ? 0.12 : -0.12), 66, 0.35, -0.133);
  }
  const street = lit("#a8a4b7", brew("calle"));
  function neighbour(
    origin: number,
    z: number,
    left: number,
    top: number,
    right: number,
    yaw: number,
  ) {
    const w = (right - left) * 0.0127,
      h = (724 - top) * 0.0127;
    add(
      relief([2172, 724], [left, top, right, 723]),
      street,
      origin + (Math.cos(yaw) * w) / 2,
      h / 2,
      z,
      w,
      h,
      1,
      yaw,
    );
    box(
      dark,
      origin + (Math.cos(yaw) * w) / 2,
      h / 2,
      z - Math.cos(yaw) * 3.01,
      w,
      h,
      6,
    );
  }
  const block = 2172 * 0.0127;
  for (const [origin, rear] of [
    [-6.6 - block, false],
    [5.4, false],
    [block / 2, true],
    [-block / 2, true],
    [1.5 * block, true],
  ] as const) {
    for (const [a, b, c] of [
      [0, 203, 353],
      [353, 67, 975],
      [975, 267, 1285],
      [1285, 302, 1795],
      [1795, 247, 2172],
    ])
      neighbour(
        origin + (rear ? -1 : 1) * a * 0.0127,
        rear ? 20.25 : -0.12,
        a,
        b,
        c,
        rear ? pi : 0,
      );
  }
  // The free camera can look along the street in either direction.
  const distant = lit("#676175", street.map!);
  const blockEnd = relief([2172, 724], [0, 208, 2172, 723]);
  for (const side of [-1, 1])
    add(blockEnd, distant, side * 25.8, 2.61, 10, 23, 5.5, 1, (-side * pi) / 2);
  const tree = new T.MeshBasicMaterial({
    map: brew("naranjo"),
    side: T.DoubleSide,
    color: "#b6a590",
    alphaTest: 0.43,
  });
  for (const [x, z, h] of [
    [-8.55, 2.4, 6.6],
    [7.43, 2.25, 6.3],
    [-14, 2.34, 6.7],
    [21, 2.34, 6.4],
    [-21, 18, 7.8],
    [21, 18, 7.1],
    [12, 18, 8],
    [-7, 18, 6],
    [3, 18, 7],
  ]) {
    for (const yaw of [0, pi / 2]) {
      panel(
        tree,
        x + 0.066 * h * Math.cos(yaw),
        h * 0.497,
        z - 0.066 * h * Math.sin(yaw),
        h * 0.8,
        h,
        yaw,
      );
    }
    shadow(x, z, 4, 3);
  }
  for (const x of [-8.34, 9, 17]) {
    tube(iron, x, 3.3, 2.48, 0.066, 6.6);
    tube(iron, x, 6.57, 3.18, 0.032, 1.5, 0, pi / 2);
    box(iron, x, 6.53, 3.92, 0.33, 0.14, 0.64);
    box(pearl, x, 6.451, 3.92, 0.29, 0.023, 0.58);
    halo(x, 6.4, 3.92, 1.8);
  }
  for (let n = 0; n < 5; n++)
    for (let j = -1; j <= 1; j++) {
      const x = j * 16 + 1,
        t = 6.23 + n * 0.137;
      box(dark, x - 4, t, 1.55 + n * 0.06, 8.02, 0.013, 0.013, 0, -0.048);
      box(dark, x + 4, t, 1.55 + n * 0.06, 8.02, 0.013, 0.013, 0, 0.048);
    }

  // Survey points on the elevation. The opening is left unmeshed all
  // the way through the wall. Its centre falls on the entrance path.
  const fx = (u: number) => -6.6 + (12 * u) / 1774,
    fy = (v: number) => 6.35 * (1 - v / 887);
  const facade = lit("#ffffff", front);
  function cut(
    u: number,
    v: number,
    u2: number,
    v2: number,
    z: number,
    g?: T.BufferGeometry,
    mat = facade,
  ) {
    add(
      g ?? relief([1774, 887], [u, v, u2, v2]),
      mat,
      fx((u + u2) / 2),
      fy((v + v2) / 2),
      z,
      fx(u2) - fx(u),
      fy(v) - fy(v2),
      1,
    );
  }
  const left = fx(1442),
    right = fx(1650),
    lintel = fy(540);
  for (const [a, b, h] of [
    [-6.6, left, 0],
    [left, right, lintel],
    [right, 5.4, 0],
  ]) {
    box(plaster, (a + b) / 2, (6.35 + h) / 2, -0.24, b - a, 6.35 - h, 0.28);
  }
  cut(0, 0, 1160, 106, 0);
  cut(0, 106, 26, 887, 0);
  cut(26, 106, 1160, 365, -0.09);
  const letters = facade.clone();
  letters.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      "#include <map_fragment>\n if (diffuseColor.r < .125) discard;",
    );
  };
  for (const z of [-0.04, 0.015, 0.064, 0.11])
    cut(50, 118, 1146, 311, z, undefined, letters);
  for (const v of [110, 212, 303, 357])
    box(iron, fx(593), fy(v), -0.016, 7.69, 0.039, 0.088);
  cut(
    26,
    365,
    1160,
    881,
    -0.038,
    relief(
      [1774, 887],
      [26, 365, 1160, 881],
      [1, 336],
      (_, v) => 0.014 * Math.cos(v * pi * 112),
    ),
  );
  for (const u of [25, 1158])
    box(iron, fx(u), fy(497), 0.015, 0.055, 5.56, 0.105);
  box(iron, fx(593), 0.021, 0.005, 7.7, 0.042, 0.13);
  cut(1160, 0, 1774, 540, 0.01);
  cut(1160, 540, 1442, 887, 0.01);
  cut(1650, 540, 1774, 887, 0.01);
  cut(
    1364,
    52,
    1605,
    345,
    0.058,
    relief(
      [1774, 887],
      [1364, 52, 1605, 345],
      [18, 2],
      (u) => 0.073 * Math.sin(u * pi),
    ),
  );
  for (const u of [1196, 1222, 1273, 1300])
    box(iron, fx(u), fy(603), 0.059, 0.016, 2.35, 0.065);
  for (const x of [left - 0.035, right + 0.035]) {
    box(iron, x, lintel / 2, -0.082, 0.087, lintel, 0.27);
    box(brass, x, lintel / 2, 0.063, 0.013, lintel, 0.018);
  }
  // Projecting black iron canopy with lit soffit and side struts.
  box(iron, 3.815, fy(470), 0.554, 2.755, 0.845, 1.105);
  cut(1333, 409, 1743, 532, 1.12);
  for (const x of [2.46, 5.16]) {
    box(iron, x, fy(463), 0.57, 0.075, 0.077, 1.36, 0, 0, 0.74);
    for (let j = 0; j < 8; j++)
      box(iron, x, fy(474), 0.12 + j * 0.13, 0.079, 0.862, 0.037);
    for (const y of [fy(420), fy(522)])
      add(sphere, brass, x, y, 1.131, 0.024, 0.024, 0.024);
  }
  for (const x of [2.84, 3.85, 4.82]) {
    tube(pearl, x, 2.55, 0.82, 0.072, 0.023);
    halo(x, 2.517, 0.82, 0.67);
    panel(pool, x, 0.012, 0.84, 2.75, 3, 0, -pi / 2);
  }
  for (const u of [162, 475, 886, 1305, 1673]) {
    const x = fx(u);
    tube(iron, x, 6.04, 0.209, 0.016, 0.42, 0, pi / 2);
    tube(iron, x, 5.99, 0.418, 0.017, 0.11);
    add(
      new T.CylinderGeometry(0.048, 0.159, 0.097, 20),
      iron,
      x,
      5.925,
      0.418,
      1,
      1,
      1,
    );
    tube(pearl, x, 5.873, 0.418, 0.126, 0.013);
    halo(x, 5.841, 0.42, 0.8);
  }
  shadow(-1.2, 0.022, 15, 1.36);
  const doors = new T.Group();
  const glass = new T.MeshBasicMaterial({
    color: "#544834",
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const rim = lit("#231c16"),
    pull = lit("#b68247");
  const hinges = [left, right].map((x, i) => {
    const sign = i ? -1 : 1,
      pivot = new T.Group();
    pivot.position.set(x, 0, -0.18);
    const half = (right - left) / 2;
    function piece(
      m: T.Material,
      dx: number,
      y: number,
      w: number,
      h: number,
      d: number,
      z = 0,
    ) {
      const o = new T.Mesh(cube, m);
      o.position.set(sign * dx, y, z);
      o.scale.set(w, h, d);
      materials.add(m);
      pivot.add(o);
    }
    piece(glass, half / 2, lintel / 2, half, lintel, 0.018);
    for (const dx of [0.028, half - 0.028])
      piece(rim, dx, lintel / 2, 0.056, lintel, 0.066);
    for (const y of [0.12, 0.82, lintel - 0.053])
      piece(rim, half / 2, y, half, y < 0.5 ? 0.24 : 0.09, 0.064);
    for (const dz of [-0.093, 0.093]) {
      piece(pull, half - 0.107, 1.2, 0.026, 0.67, 0.026, dz);
      for (const y of [0.91, 1.49])
        piece(pull, half - 0.107, y, 0.024, 0.021, 0.093, dz / 2);
    }
    doors.add(pivot);
    return pivot;
  });
  scene.add(doors);

  // Exposed ceiling, ducts and warm pools of light down the two aisles.
  const floorboard = finish(
    "#dbd2c8",
    brew("superficie-2", 4, 6),
    0.34,
    3.75,
    false,
    true,
  );
  // Floor shadows throughout the interior are baked in scripts/bake-floor.mjs.
  floor(floorboard, -0.56, -8.092, 12, 16.184);
  box(brass, 2.056, 0.003, -16.184, 3.03, 0.006, 0.064);
  add(grid, brick, -6.43, 2.24, -8.4, 16.5, 4.48, 1, pi / 2);
  add(grid, brick, 5.35, 2.24, -8.4, 16.5, 4.48, 1, -pi / 2);
  floorCeiling();
  function floorCeiling() {
    add(grid, walnut, -0.55, 4.53, -8.2, 12, 16, 1, 0, 0, pi / 2);
    for (let n = 0; n < 60; n++)
      box(iron, -0.55, 4.42, -0.35 - n * 0.267, 11.85, 0.136, 0.058);
    for (const x of [-5.2, -2.1, 0.05, 1.34, 3.45, 5.17]) {
      box(iron, x, 4.16, -8.2, 0.14, 0.42, 16);
      box(iron, x, 3.956, -8.2, 0.265, 0.029, 16);
    }
    for (let n = 0; n < 7; n++) {
      const z = -0.87 - n * 2.45;
      box(walnut, -0.52, 3.86, z, 11.85, 0.28, 0.16);
      box(iron, -0.52, 3.718, z, 11.85, 0.026, 0.202);
      for (let i = 0; i < 4; i++) {
        box(wood, 3.55, 3.704, z - i * 0.234, 3.6, 0.12, 0.088);
      }
      for (const x of [-4.9, -0.38, 1.98, 3.69]) {
        tube(iron, x, 3.61, z, 0.102, 0.21);
        tube(pearl, x, 3.5, z, 0.076, 0.015);
        halo(x, 3.49, z, 0.53);
      }
    }
    for (const x of [-3.24, -2.68, 1.03, 1.49]) {
      tube(iron, x, 3.48, -8.26, 0.141, 15.6, 0, pi / 2);
      for (let n = 0; n < 13; n++)
        tube(steel, x, 3.48, -1.3 - n * 1.19, 0.15, 0.022, 0, pi / 2);
    }
    for (const x of [2.58, 2.69, 2.8, -1.81, -1.65])
      tube(brass, x, 3.51, -8.3, 0.024, 15.54, 0, pi / 2);
  }
  const shadeShape = lathe([
    [0.204, 0],
    [0.208, 0.017],
    [0.166, 0.044],
    [0.081, 0.145],
    [0.05, 0.152],
    [0.048, 0.205],
    [0, 0.206],
  ]);
  function pendant(x: number, z: number, y: number) {
    tube(iron, x, (y + 3.84) / 2, z, 0.008, 3.84 - y);
    add(shadeShape, iron, x, y, z, 1, 1, 1);
    tube(amber, x, y, z, 0.202, 0.012);
    add(sphere, pearl, x, y - 0.016, z, 0.057, 0.063, 0.057);
    halo(x, y - 0.06, z, 0.74);
  }
  const posters = lit("#fff3e1", brew("afiches"));
  // Interior surfaces seen when turning round or walking the narrow side aisle.
  const reverse = lit("#ead6bd", brew("persiana"));
  add(
    relief([1, 1], [0, 0, 1, 1], [16, 166], (u, v) =>
      u > 0.235 && u < 0.73 && v > 0.145 && v < 0.88
        ? 0.012 * Math.cos(2 * pi * 34 * v)
        : 0,
    ),
    reverse,
    -1.631,
    1.812,
    -0.414,
    9.566,
    3.624,
    1,
    pi,
  );
  for (const f of [0.22, 0.744]) {
    const x = 3.152 - 9.566 * f;
    box(iron, x, 1.839, -0.452, 0.078, 3.678, 0.072);
    box(brass, x, 1.839, -0.494, 0.009, 3.678, 0.013);
  }
  for (const f of [0.132, 0.5, 0.897])
    halo(3.152 - 9.566 * f, 3.183, -0.578, 0.777);
  const windowWall = lit("#ead8c0", brew("ventanal"));
  panel(windowWall, -6.368, 1.807, -5.29, 9.82, 3.614, pi / 2);
  for (const u of [0.316, 0.479, 0.618, 0.754, 0.887, 0.998]) {
    box(iron, -6.331, 2.068, -0.38 - u * 9.82, 0.086, 2.694, 0.03);
  }
  for (const y of [0.713, 1.223, 1.709, 2.221, 2.723, 3.359]) {
    box(iron, -6.337, y, -6.84, 0.048, 0.017, 6.731);
  }
  for (const y of [0.705, 3.585])
    box(walnut, -6.31, y, -5.31, 0.164, 0.056, 9.768);
  for (const z of [-0.842, -2.984, -4.176, -7.489])
    halo(-6.26, 2.932, z, 0.644);
  const enamel = lit(
    "#ced8c1",
    art(512, 128, (c) => {
      c.fillStyle = "#143325";
      c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#ebe8cf";
      c.lineWidth = 4;
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = "#f8efd9";
      c.font = "600 78px Arial";
      c.textAlign = "center";
      c.fillText("SALIDA", 256, 93);
    }),
  );
  box(iron, 3.85, 2.832, -0.464, 0.871, 0.238, 0.145);
  panel(enamel, 3.85, 2.832, -0.544, 0.826, 0.207, pi);
  // The screens high on the right-hand beams show the band's live set.
  const concert = photo("porter-live.jpg");
  const screen = lit("#c5d6f3", concert);
  const concertCrop = relief([1, 1], [0.006, 0.292, 0.994, 0.71]);
  for (const z of [-6.53, -11.42]) {
    tube(iron, 2.981, 3.582, z, 0.031, 0.4);
    box(iron, 2.981, 3.052, z, 1.085, 0.635, 0.083, -0.29, 0, 0.184);
    add(
      concertCrop,
      screen,
      2.966,
      3.041,
      z + 0.047,
      1.028,
      0.579,
      1,
      -0.29,
      0,
      0.184,
    );
  }
  // Vary depth across the two hammered copper fermenters.
  add(
    relief([2172, 724], [0, 0, 2172, 724], [148, 40], (u, v) => {
      const d = Math.min(Math.abs(u - 0.467), Math.abs(u - 0.566)) / 0.041;
      const taper = Math.max(0, Math.min(1, (v - 0.355) * 6.8, (1 - v) * 22));
      return Math.sqrt(Math.max(0, taper * taper - d * d)) * 0.348;
    }),
    posters,
    5.294,
    1.904,
    -7.775,
    11.1,
    3.69,
    1,
    -pi / 2,
  );
  for (const z of [-2.25, -6.45, -9.22, -13.33]) {
    box(walnut, 5.15, 1.88, z, 0.29, 3.74, 0.235);
    for (let n = -3; n <= 3; n++)
      box(iron, 4.997, 2.41, z + 0.03 * n, 0.018, 2.28, 0.012);
  }
  for (const z of [-3.1, -4.04, -4.95, -10.5, -11.92, -12.88]) {
    tube(iron, 4.98, 3.51, z, 0.074, 0.18);
    tube(amber, 4.98, 3.416, z, 0.062, 0.018);
  }
  // Bench and high tables, each place setting slightly different.
  // Keep the same small mesh for each repeated bevel. Subdivisions are
  // concentrated on the edges, leaving the broad faces almost flat.
  function beveled(w: number, h: number, d: number, r: number, bend = 0) {
    const mesh = new T.BoxGeometry(w, h, d, 4, 4, 4);
    const pos = mesh.attributes.position,
      norm = mesh.attributes.normal;
    const size = new T.Vector3(w, h, d).multiplyScalar(0.5);
    const inner = size.clone().subScalar(r),
      lower = inner.clone().negate();
    const p = new T.Vector3(),
      q = new T.Vector3(),
      n = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      for (const axis of ["x", "y", "z"] as const) {
        if (Math.abs(p[axis]) > 0.001 && Math.abs(p[axis]) < size[axis] * 0.8)
          p[axis] = Math.sign(p[axis]) * inner[axis];
      }
      q.copy(p).clamp(lower, inner);
      n.subVectors(p, q).normalize();
      p.copy(q).addScaledVector(n, r);
      if (bend) {
        p.z -= bend * ((2 * p.x) / w) ** 2;
        n.x += (n.z * 8 * bend * p.x) / (w * w);
        n.normalize();
      }
      pos.setXYZ(i, p.x, p.y, p.z);
      norm.setXYZ(i, n.x, n.y, n.z);
    }
    return mesh;
  }

  // Oxblood upholstery, grain and a double row of saddle stitches.
  const hide = art(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    for (const [t, col] of [
      [0, "#4b251b"],
      [0.08, "#956346"],
      [0.4, "#bd8969"],
      [0.86, "#9e684b"],
      [1, "#543122"],
    ] as const)
      g.addColorStop(t, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    const pixels = c.getImageData(0, 0, 256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grain = 14 * Math.sin(i * 6.43 + Math.sin(i * 12.13) * 24);
      for (let k = 0; k < 3; k++) pixels.data[i + k] += grain;
    }
    c.putImageData(pixels, 0, 0);
    c.setLineDash([3, 2]);
    c.strokeStyle = "#dab595a9";
    for (const offset of [12, 15])
      c.strokeRect(offset, offset, 256 - 2 * offset, 256 - 2 * offset);
  });
  const leather = finish("#b77669", hide, 0.13, 3.4);
  const backPad = beveled(0.182, 0.599, 0.356, 0.042);
  const cushion = beveled(0.607, 0.118, 0.356, 0.035);
  box(walnut, 4.973, 0.328, -7.87, 0.607, 0.656, 11.45);
  box(dark, 5.127, 0.992, -7.87, 0.237, 0.71, 11.45);
  box(brass, 4.663, 0.599, -7.87, 0.015, 0.01, 11.42);
  for (let j = 0; j < 31; j++) {
    const z = -2.36 - j * 0.363;
    add(backPad, leather, 5.033, 1.071, z, 1, 1, 1, 0, -0.068);
    add(cushion, leather, 4.933, 0.717, z, 1, 1, 1);
    add(sphere, brass, 4.937, 1.045, z, 0.008, 0.012, 0.012);
  }

  // Polished, transparent beer glasses. The reflected surroundings change
  // as the visitor walks by. Render liquid and foam as solid geometry first.
  const rimGlass = lathe([
    [0, 0],
    [0.03, 0],
    [0.035, 0.004],
    [0.036, 0.013],
    [0.044, 0.132],
    [0.046, 0.148],
    [0.045, 0.16],
    [0.043, 0.161],
    [0.042, 0.158],
    [0.041, 0.135],
    [0.033, 0.012],
    [0, 0.012],
  ]);
  const crystal = new T.ShaderMaterial({
    uniforms: { pub: { value: env } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 N, V;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        vec4 point=m*vec4(position,1.);
        N=mat3(m)*normal;
        V=cameraPosition-point.xyz;
        gl_Position=projectionMatrix*viewMatrix*point;
      }`,
    fragmentShader: `
      varying vec3 N,V;
      uniform sampler2D pub;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 r=reflect(-v,n);
        vec2 st=vec2(atan(r.z,r.x)*.159155+.5,asin(clamp(r.y,-1.,1.))*.31831+.5);
        vec3 light=textureLod(pub,st,.72).rgb;
        float grazing=pow(max(0.,1.-abs(dot(n,v))),3.);
        float stripe=pow(max(0.,dot(normalize(r.xz),vec2(.8,-.6))),160.);
        vec3 colour=vec3(.29,.25,.2)*grazing + light*1.9 + vec3(.75,.66,.54)*stripe;
        gl_FragColor=vec4(colour,clamp(.054+light.r*.78+grazing*.72+stripe*.61,0.,.94));
        #include <colorspace_fragment>
      }`,
  });
  const ale = lathe([
    [0, 0.013],
    [0.032, 0.013],
    [0.04, 0.122],
    [0.042, 0.139],
    [0, 0.139],
  ]);
  const brewTint = art(192, 192, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 192);
    g.addColorStop(0, "#b55814");
    g.addColorStop(0.6, "#dd7b11");
    g.addColorStop(0.88, "#f8bf46");
    g.addColorStop(1, "#8b3e11");
    c.fillStyle = g;
    c.fillRect(0, 0, 192, 192);
    c.fillStyle = "#fffede66";
    for (let i = 1; i < 140; i++) {
      c.beginPath();
      c.arc(
        96 + Math.sin(i * 21.23) * 94,
        (i * 29) % 192,
        0.45 + 0.3 * Math.cos(i),
        0,
        2 * pi,
      );
      c.fill();
    }
  });
  const pale = finish("#ffdebc", brewTint, 0.08, 2),
    porterAle = finish("#693d2e", brewTint, 0.12, 2);
  const foam = lathe([
    [0.041, 0.138],
    [0.042, 0.145],
    [0.042, 0.151],
    [0.039, 0.154],
    [0, 0.155],
  ]);
  const cream = finish("#f8e7c5");
  const coaster = finish("#bfa279");
  let glassNumber = 0;
  function drink(x: number, z: number, y: number) {
    shadow(x, z, 0.223, 0.194, y + 0.0006);
    tube(coaster, x, y + 0.002, z, 0.058, 0.004);
    const style = glassNumber++ % 5;
    const height = style === 1 ? 0.83 : 1;
    add(rimGlass, crystal, x, y + 0.004, z, 1, height, 1);
    if (style !== 1) {
      add(ale, style === 3 ? porterAle : pale, x, y + 0.004, z, 1, height, 1);
      add(foam, cream, x, y + 0.004, z, 1, height, 1);
    }
  }

  const ring = new T.TorusGeometry(0.22, 0.011, 6, 28);
  const chairBack = beveled(0.412, 0.146, 0.035, 0.014, 0.036);
  const woodSeat = lathe([
    [0, -0.026],
    [0.198, -0.026],
    [0.208, -0.023],
    [0.212, -0.015],
    [0.212, 0.014],
    [0.205, 0.024],
    [0.193, 0.027],
  ]);
  const seatTop = new T.CircleGeometry(0.197, 28);
  function stool(x: number, z: number, yaw: number, back = false) {
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    const pos = (u: number, v: number) => [
      x + u * cos + v * sin,
      z - u * sin + v * cos,
    ];
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const [a, b] = pos(i * 0.148, j * 0.148);
        box(iron, a, 0.349, b, 0.03, 0.71, 0.03, yaw, 0.091 * i, -0.091 * j);
        const [c, d] = pos(i * 0.18, j * 0.18);
        tube(iron, c, 0.012, d, 0.023, 0.024);
      }
    add(ring, iron, x, 0.26, z, 1, 1, 1, 0, 0, pi / 2);
    tube(iron, x, 0.698, z, 0.199, 0.046);
    add(woodSeat, walnut, x, 0.74, z, 1, 1, 1, yaw);
    add(seatTop, wood, x, 0.7675, z, 1, 1, 1, yaw, 0, -pi / 2);
    if (back) {
      for (const sign of [-1, 1]) {
        const [a, b] = pos(sign * 0.156, 0.165);
        box(iron, a, 0.895, b, 0.022, 0.46, 0.022, yaw, 0, 0.13);
        const [e, f] = pos(sign * 0.156, 0.208);
        add(sphere, brass, e, 1.092, f, 0.01, 0.01, 0.01);
      }
      const [a, b] = pos(0, 0.208);
      add(chairBack, wood, a, 1.092, b, 1, 1, 1, yaw, 0, 0.13);
    }
  }
  // Small, double-sided tent cards in a timber holder. Two-tone ink on
  // uncoated stock, so lettering stays legible away from direct lighting.
  const print = art(384, 512, (c) => {
    c.fillStyle = "#202825";
    c.fillRect(0, 0, 384, 512);
    c.strokeStyle = "#c29c65";
    c.lineWidth = 3;
    c.strokeRect(16, 16, 352, 480);
    c.lineWidth = 1;
    c.strokeRect(22, 22, 340, 468);
    c.textAlign = "center";
    c.fillStyle = "#edd3a9";
    c.font = "bold 63px Georgia,serif";
    c.fillText("PORTER", 192, 122);
    c.font = "18px Georgia,serif";
    c.fillText("B R E W    H O U S E", 192, 159);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(192, 265, 70, 0, 2 * pi);
    c.stroke();
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.moveTo(192, 304);
      c.lineTo(192, 224);
      c.stroke();
      for (let j = 0; j < 5; j++) {
        c.beginPath();
        c.ellipse(
          192 + sign * 14,
          238 + j * 15,
          16,
          5,
          sign * -0.62,
          0,
          2 * pi,
        );
        c.fill();
      }
    }
    c.font = "italic 36px Georgia,serif";
    c.fillText("La carta", 192, 403);
    c.font = "17px Georgia,serif";
    c.fillText("T U C U M Á N", 192, 453);
  });
  const card = lit("#ffe5bf", print);
  const plank = beveled(1.64, 0.074, 0.299, 0.006);
  let tableNumber = 0;
  function table(x: number, z: number, depth = 1.64) {
    const index = tableNumber++;
    for (const sign of [-1, 1]) {
      const b = z + sign * (depth / 2 - 0.147);
      box(iron, x, 0.035, b, 0.77, 0.064, 0.066);
      box(iron, x, 0.926, b, 0.816, 0.049, 0.066);
      for (const i of [-1, 1]) {
        box(iron, x + 0.33 * i, 0.489, b, 0.057, 0.965, 0.062);
        tube(iron, x + i * 0.33, 0.014, b, 0.041, 0.028);
      }
      box(iron, x + sign * 0.33, 0.206, z, 0.033, 0.032, depth - 0.27);
    }
    box(walnut, x, 0.952, z, 0.88, 0.031, depth - 0.032);
    for (const i of [-1, 0, 1])
      add(
        plank,
        i === 0 && index % 3 === 2 ? walnut : wood,
        x + i * 0.301,
        0.994,
        z,
        depth / 1.64,
        1,
        1,
        pi / 2 + i * pi,
      );
    for (const side of [-1, 1]) {
      const offset = random();
      if (side < 0 && index % 4 === 2) continue;
      drink(
        x + side * (0.225 + 0.06 * offset),
        z + 0.39 * side + offset * 0.13,
        1.032,
      );
    }
    const azimuth = pi / 2 + Math.sin(index * 3.7) * 0.25;
    const centreZ = z + 0.135 * Math.cos(index * 1.54);
    shadow(x, centreZ, 0.255, 0.388, 1.032);
    if (index % 3 !== 1) {
      box(walnut, x, 1.051, centreZ, 0.178, 0.04, 0.083, azimuth);
      box(brass, x, 1.066, centreZ, 0.165, 0.005, 0.086, azimuth);
      box(iron, x, 1.16, centreZ, 0.144, 0.18, 0.004, azimuth);
      for (const a of [azimuth, azimuth + pi])
        panel(
          card,
          x + 0.003 * Math.sin(a),
          1.16,
          centreZ + 0.003 * Math.cos(a),
          0.144,
          0.18,
          a,
        );
    } else {
      tube(iron, x, 1.038, centreZ, 0.058, 0.012);
      tube(brass, x, 1.082, centreZ, 0.042, 0.081);
      tube(cream, x, 1.121, centreZ, 0.039, 0.005);
      add(sphere, pearl, x, 1.136, centreZ, 0.005, 0.015, 0.005);
      halo(x, 1.143, centreZ, 0.255);
      panel(pool, x, 1.033, centreZ, 0.605, 0.606, 0, -pi / 2);
    }
  }
  for (let n = 0; n < 5; n++) {
    const z = -4.05 - n * 2.45;
    pendant(4.33, z, 2.53);
    table(4.18, z);
    for (const sign of [-1, 1])
      stool(
        3.392 + random() * 0.12,
        z + 0.452 * sign,
        random() * 0.4 - pi / 2 - 0.2,
        true,
      );
  }

  // The bar wraps around a recessed service aisle with a lit display.
  const barLight = lit("#ffdf9b");
  const barPanel = lit(
    "#ffda9e",
    art(256, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      for (const [at, col] of [
        [0, "#9e6d3c"],
        [0.11, "#ffffed"],
        [0.35, "#ffeab7"],
        [0.93, "#b88c59"],
        [1, "#896137"],
      ] as const)
        g.addColorStop(at, col);
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
      for (let n = 0; n < 10500; n++) {
        c.fillStyle = "rgba(50,19,0,.066)";
        c.fillRect(random() * 256, random() * 256, random() * 12, random() * 2);
      }
    }),
  );
  const edge = beveled(0.968, 0.046, 7.395, 0.009);
  for (const x of [-4.34, -0.99]) {
    add(slab, walnut, x, 0.49, -7.46, 0.662, 0.981, 7.24);
    add(slab, timber, x, 1.02, -7.46, 0.97, 0.099, 7.395);
    box(iron, x, 1.074, -7.46, 0.969, 0.009, 7.393);
    add(edge, timber, x, 1.082, -7.46, 1, 1, 1);
    for (const sign of [-1, 1])
      box(brass, x + sign * 0.484, 1.058, -7.46, 0.006, 0.005, 7.396);
  }
  for (const z of [-4.19, -10.71]) {
    add(slab, wood, -2.664, 0.5, z, 2.71, 0.99, 0.698);
    add(slab, timber, -2.663, 1.036, z, 2.39, 0.139, 0.86);
  }
  box(walnut, -2.64, 0.511, -3.84, 3.922, 1.014, 0.048);
  for (let i = 0; i < 7; i++)
    box(iron, -2.64, 0.139 * i + 0.032, -3.811, 3.912, 0.004, 0.007);
  for (const x of [-4.61, -0.68]) box(brass, x, 0.501, -3.816, 0.012, 1, 0.019);
  panel(barPanel, -0.65, 0.522, -7.44, 5.35, 0.775, pi / 2);
  for (const y of [0.121, 0.916])
    box(brass, -0.637, y, -7.44, 0.047, 0.026, 5.42);
  box(barLight, -0.617, 0.943, -7.44, 0.134, 0.016, 5.48);
  tube(brass, -0.335, 0.219, -7.47, 0.027, 7.051, 0, pi / 2);
  tube(brass, -2.59, 0.219, -3.54, 0.027, 4.51, pi / 2);
  for (let j = 0; j < 7; j++)
    tube(iron, -0.48, 0.219, -4.03 - j * 1.142, 0.018, 0.33, pi / 2);
  for (let j = 0; j < 5; j++)
    tube(iron, -0.632 - j * 0.99, 0.219, -3.685, 0.018, 0.33, 0, pi / 2);
  for (const z of [-5.39, -6.8, -8.26, -9.78]) {
    stool(-0.05 + random() * 0.12, z, random(), false);
    drink(-0.824, z, 1.106);
  }
  for (let n = 0; n < 5; n++) {
    panel(shade, -0.642, 0.119, -5.18 - n * 1.14, 2.65, 0.401, pi / 2);
  }
  box(iron, -2.56, 1.68, -7.52, 0.49, 3.36, 4.27);
  const service = lit("#fff1dc", brew("contrabarra"));
  panel(service, -4.68, 0.51, -7.46, 7.147, 0.98, -pi / 2);
  add(
    relief([1, 1], [0.22, 0.024, 0.797, 0.634]),
    service,
    -2.818,
    2.156,
    -7.52,
    4.27,
    2.223,
    1,
    -pi / 2,
  );
  for (const y of [1.127, 1.619, 2.15, 2.623, 3.258]) {
    box(iron, -2.866, y, -7.52, 0.147, 0.029, 4.269);
    box(brass, -2.946, y, -7.52, 0.017, 0.009, 4.258);
  }
  for (const z of [-5.408, -6.756, -8.255, -9.632]) {
    box(iron, -2.877, 2.204, z, 0.173, 2.196, 0.039);
  }
  const cellar = lit("#edead4", shelf);
  panel(cellar, -2.309, 2.17, -7.52, 4.2, 2.1, pi / 2);
  for (const y of [1.21, 1.662, 2.143, 2.616, 3.222]) {
    box(iron, -2.24, y, -7.52, 0.179, 0.026, 4.23);
    box(brass, -2.144, y, -7.52, 0.015, 0.012, 4.23);
    box(barLight, -2.199, y - 0.016, -7.52, 0.062, 0.007, 4.072);
  }
  for (const z of [-5.414, -6.767, -8.259, -9.625])
    box(iron, -2.219, 2.235, z, 0.193, 2.21, 0.043);
  box(walnut, -2.49, 3.417, -7.52, 2.28, 0.35, 5.07);
  for (let j = 0; j < 8; j++)
    box(barLight, -1.86, 3.237, -5.47 - j * 0.575, 0.749, 0.012, 0.299);
  box(steel, -2.089, 1.083, -7.52, 0.862, 0.119, 4.4);
  // Bottles in front of the shelves provide parallax from the doorway.
  const bottle = lathe([
    [0, 0],
    [0.043, 0.002],
    [0.044, 0.19],
    [0.039, 0.204],
    [0.017, 0.224],
    [0.014, 0.314],
    [0, 0.314],
  ]);
  const bottles = [
    finish("#535431", undefined, 0.62, 0.7, true),
    finish("#905632", undefined, 0.63, 0.6, true),
    finish("#363737", undefined, 0.89, 0.7, true),
  ];
  const labels = ["#ede0bd", "#1a2021", "#b65c3e", "#49634d", "#dcc393"].map(
    (color, i) =>
      finish(
        "#fffaed",
        art(384, 128, (c) => {
          c.fillStyle = color;
          c.fillRect(0, 0, 384, 128);
          c.fillStyle = i === 0 || i === 4 ? "#311d12" : "#fff0ce";
          c.textAlign = "center";
          for (const x of [96, 288]) {
            c.fillRect(x - 84, 12, 168, 2);
            c.fillRect(x - 84, 114, 168, 2);
            c.font = "bold 30px Georgia";
            c.fillText(
              ["VERMUT", "DRY GIN", "BITTER", "AMARO", "WHISKY"][i],
              x,
              63,
            );
            c.font = "15px Georgia";
            c.fillText("R E S E R V A", x, 92);
          }
        }),
      ),
  );
  for (const base of [1.143, 1.685, 2.16, 2.634]) {
    for (let i = 0; i < 30; i++) {
      if (random() < 0.48) continue;
      const z = -5.637 - i * 0.131 + random() * 0.03;
      const x = base < 1.2 ? -1.943 : -2.206;
      const scale = 0.8 + random() * 0.46;
      add(bottle, bottles[i % 3], x, base, z, 1, scale, 1);
      tube(
        labels[(i + Math.round(base * 16)) % labels.length],
        x,
        base + 0.116 * scale,
        z,
        0.045,
        0.108 * scale,
      );
      tube(
        i % 2 === 0 ? brass : iron,
        x,
        base + 0.307 * scale,
        z,
        0.016,
        0.038 * scale,
      );
    }
  }
  for (const z of [-4.22, -10.74]) {
    for (const x of [-4.3, -1.23]) {
      box(iron, x, 2.34, z, 0.127, 2.471, 0.128);
      for (const y of [1.162, 3.21, 3.48])
        box(steel, x, y, z, 0.153, 0.074, 0.155);
    }
    pendant(-2.86, z, 2.388);
  }
  // Draught tower, levers, faucets and drip tray.
  for (const z of [-6.15, -8.978]) {
    box(iron, -0.815, 1.114, z, 0.378, 0.016, 1.26);
    for (let i = 0; i < 12; i++)
      box(steel, -0.981 + i * 0.029, 1.124, z, 0.009, 0.003, 1.222);
    tube(brass, -1.074, 1.526, z, 0.073, 1.425, 0, pi / 2);
    for (const j of [-1, 1]) {
      tube(brass, -1.074, 1.312, z + j * 0.58, 0.054, 0.426);
      tube(brass, -1.074, 1.129, z + j * 0.58, 0.092, 0.045);
      tube(brass, -1.074, 1.526, z + j * 0.694, 0.087, 0.038, 0, pi / 2);
    }
    for (let i = -2; i <= 2; i++) {
      const b = z + i * 0.223;
      tube(steel, -0.959, 1.507, b, 0.026, 0.219, pi / 2);
      tube(brass, -0.881, 1.549, b, 0.019, 0.122);
      tube(iron, -0.881, 1.654, b, 0.028, 0.135);
      tube(steel, -0.856, 1.453, b, 0.015, 0.092, -0.3);
      tube(brass, -0.881, 1.708, b, 0.03, 0.019);
      add(rimGlass, crystal, -1.303, 1.116, b, 1, 1, 1);
    }
  }
  // Wooden barrel at the entrance end of the counter.
  const barrel = lathe([
    [0, 0],
    [0.325, 0],
    [0.368, 0.24],
    [0.381, 0.456],
    [0.369, 0.691],
    [0.326, 0.917],
    [0.303, 0.917],
    [0.301, 0.869],
    [0, 0.869],
  ]);
  add(barrel, wood, -1.375, 0, -3.262, 1, 1, 1);
  for (const [r, y] of [
    [0.335, 0.043],
    [0.372, 0.227],
    [0.377, 0.65],
    [0.34, 0.852],
  ])
    tube(iron, -1.375, y, -3.262, r, 0.045);
  for (let i = 0; i < 150; i++) {
    const a = random() * 2 * pi,
      r = 0.279 * Math.sqrt(random());
    add(
      sphere,
      i % 2 ? wood : walnut,
      -1.375 + r * Math.cos(a),
      0.909 + random() * 0.032 - r * 0.11,
      -3.262 + r * Math.sin(a),
      0.027,
      0.015,
      0.02,
      a,
    );
  }

  // The back partition leaves a second passage for the patio.
  box(dark, -2.922, 2.17, -16.161, 6.98, 4.34, 0.304);
  box(dark, 4.451, 2.17, -16.161, 1.81, 4.34, 0.304);
  box(walnut, 2.05, 3.803, -16.161, 3.039, 1.067, 0.304);
  const book = brew("biblioteca");
  add(
    relief([1, 1], [0.009, 0, 0.979, 0.994]),
    service,
    -2.92,
    1.392,
    -16.334,
    6.966,
    2.784,
    1,
    pi,
  );
  box(walnut, -2.918, 2.808, -16.357, 6.974, 0.121, 0.133);
  for (let i = 0; i <= 10; i++)
    box(iron, -6.359 + i * 0.689, 0.486, -16.352, 0.024, 0.912, 0.031);
  for (const x of [-5.32, -1.468]) {
    tube(amber, x, 2.887, -16.515, 0.058, 0.148);
    halo(x, 2.873, -16.551, 0.724);
  }
  add(
    relief([1, 1], [0.732, 0, 0.983, 1]),
    windowWall,
    4.454,
    1.818,
    -16.332,
    1.796,
    3.636,
    1,
    pi,
  );
  panel(lit("#ffeccc", book), -2.92, 1.835, -15.992, 6.95, 2.78);
  box(walnut, -2.879, 0.221, -15.915, 7, 0.442, 0.319);
  for (const x of [-3.783, -2.792, -1.821, -0.86, -0.375, 0.53])
    box(iron, x, 1.813, -15.89, 0.036, 2.816, 0.23);
  for (const y of [0.47, 1.53, 2.39, 3.24])
    box(iron, -2.059, y, -15.902, 3.401, 0.031, 0.226);
  for (let n = 0; n < 6; n++) {
    for (const s of [-1, 1])
      box(
        iron,
        -0.32 + n * 0.148,
        1.85,
        -15.748,
        0.019,
        2.744,
        0.022,
        0,
        s * 0.114,
      );
  }
  add(
    relief([1, 1], [0.745, 0, 0.999, 1]),
    lit("#dbbea5", book),
    4.45,
    1.8,
    -15.998,
    1.788,
    3.48,
    1,
  );
  for (const x of [0.629, 3.493]) {
    box(iron, x, 1.64, -16, 0.088, 3.28, 0.38);
    box(brass, x, 1.64, -15.797, 0.012, 3.28, 0.045);
  }
  // Music alcove: glazing, piers, stage, mics, cables and speakers.
  const backline = lit("#ffede2", brew("show"));
  panel(backline, -6.299, 2.005, -13.081, 5.727, 3.379, pi / 2);
  for (const z of [-11.276, -14.884]) {
    add(slab, walnut, -6.148, 1.961, z, 0.298, 3.374, 0.249);
  }
  for (const y of [0.547, 1.054])
    box(iron, -6.237, y, -13.08, 0.135, 0.03, 5.529);
  for (const z of [-11.25, -14.91])
    box(iron, -6.237, 2.073, z, 0.135, 0.03, 1.9);
  add(slab, walnut, -4.337, 0.144, -13.29, 4.09, 0.288, 4.044);
  box(iron, -2.284, 0.147, -13.29, 0.04, 0.267, 4.049);
  const cone = lit("#171515"),
    cloth = finish("#2c2825");
  for (const z of [-11.67, -14.93]) {
    box(cloth, -4.871, 0.792, z, 0.564, 1.001, 0.593);
    for (const [y, r] of [
      [0.616, 0.214],
      [1.096, 0.118],
    ]) {
      tube(dark, -4.585, y, z, r, 0.025, pi / 2);
      tube(cone, -4.562, y, z, r * 0.75, 0.024, pi / 2);
    }
    box(iron, -3.229, 0.487, z, 0.571, 0.31, 0.646, 0, 0.29);
  }
  const cord = new T.TorusGeometry(0.358, 0.008, 5, 26);
  for (const z of [-12.36, -13.917]) {
    const x = -3.396;
    add(cord, iron, x - 0.306, 0.301, z, 1, 1, 1, 0, 0, pi / 2);
    tube(iron, x, 1.029, z, 0.014, 1.459);
    tube(steel, x, 1.77, z, 0.011, 0.663, 1.21);
    tube(iron, x - 0.315, 1.897, z, 0.032, 0.202, 1.26);
    add(sphere, steel, x - 0.433, 1.931, z, 0.052, 0.049, 0.049);
    for (let j = 0; j < 3; j++) {
      const yaw = (j * 2 * pi) / 3;
      box(
        iron,
        x + Math.cos(yaw) * 0.161,
        0.374,
        z - Math.sin(yaw) * 0.161,
        0.392,
        0.026,
        0.024,
        yaw,
        -0.36,
      );
    }
    tube(wood, x - 0.867, 1.061, z, 0.213, 0.083);
    tube(iron, x - 0.867, 0.665, z, 0.031, 0.755);
    tube(iron, x - 0.867, 0.31, z, 0.213, 0.035);
    shadow(x - 0.867, z, 1, 1, 0.297);
  }
  for (const z of [-11.866, -14.551]) {
    tube(iron, -4.03, 3.309, z, 0.154, 0.443, 0, 0.18);
    tube(amber, -4.03, 3.082, z, 0.132, 0.013, 0, 0.18);
    halo(-4.03, 3.065, z, 0.99);
  }
  // Courtyard, with separate foliage and string lights at different depths.
  floor(
    finish("#f5e0d4", brew("superficie-1", 4, 3), 0.23, 4, false, true),
    -0.563,
    -20.719,
    11.878,
    9.069,
  );
  const greens = lit("#ffebd6", brew("jardin"));
  panel(greens, -0.525, 2.36, -25.197, 11.92, 4.733);
  for (const x of [-6.422, 5.34])
    add(grid, brick, x, 2.04, -20.754, 9.34, 4.08, 1, x < 0 ? pi / 2 : -pi / 2);
  const palm = new T.MeshBasicMaterial({
    map: brew("palmera"),
    side: T.DoubleSide,
    alphaTest: 0.41,
    color: "#a08c6a",
  });
  for (const [x, z, h] of [
    [-4.22, -23.21, 7.7],
    [-5.24, -18.02, 5.69],
    [4.394, -23.52, 6.6],
    [4.73, -18.24, 6.41],
  ]) {
    for (const a of [0.02, 1.62]) panel(palm, x, h * 0.492, z, 0.78 * h, h, a);
  }
  for (const z of [-18.37, -21.77, -24.33]) {
    for (let j = 0; j < 17; j++) {
      const x = -5.945 + j * 0.661,
        y = 3.009 + 0.032 * (x + 0.5) ** 2;
      box(iron, x, y, z, 0.709, 0.011, 0.011, 0, 0.064 * (x + 0.5));
      tube(iron, x, y - 0.081, z, 0.015, 0.162);
      add(sphere, pearl, x, y - 0.192, z, 0.044, 0.067, 0.044);
      if (j % 2 === 0) halo(x, y - 0.214, z, 0.527);
    }
  }
  for (const x of [-3.72, -0.68, 3.58]) {
    for (const z of [-18.289, -21.951]) {
      table(x, z, 1.941);
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          stool(
            x + i * 0.786,
            z + j * 0.487,
            (i * pi) / 2 + random() * 0.189,
            true,
          );
    }
  }
  // Split the largest batches spatially so the GPU can skip furniture
  // behind the viewer. Cache bounds once, including the full curved walls.
  const view = new T.Frustum();
  const vp = new T.Matrix4();
  const chunks: { mesh: T.InstancedMesh; bounds: T.Box3 }[] = [];
  for (const [m, group] of batches) {
    materials.add(m);
    for (const [shape, matrices] of group) {
      const zones = new Map<number, T.Matrix4[]>();
      for (const pose of matrices) {
        const z = pose.elements[14],
          x = pose.elements[12];
        const key =
          matrices.length < 16 || m === bloom
            ? 0
            : z > 0
              ? 1
              : z < -16
                ? 2
                : z > -3
                  ? 3
                  : z < -11
                    ? 4
                    : x < 1
                      ? 5
                      : 6;
        if (!zones.has(key)) zones.set(key, []);
        zones.get(key)!.push(pose);
      }
      for (const instances of zones.values()) {
        const mesh = new T.InstancedMesh(shape, m, instances.length);
        if (m === sky) mesh.renderOrder = 100;
        instances.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.computeBoundingBox();
        mesh.frustumCulled = false;
        chunks.push({
          mesh,
          bounds: mesh.boundingBox!.expandByScalar(m === bloom ? 2 : 0.01),
        });
        scene.add(mesh);
      }
    }
  }
  return {
    ready: Promise.all(loaded),
    update(camera: T.PerspectiveCamera) {
      const z = camera.position.z;
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(
        vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      for (const { mesh, bounds } of chunks)
        mesh.visible = view.intersectsBox(bounds);
      const angle = doorAngle(z);
      hinges[0].rotation.y = angle;
      hinges[1].rotation.y = -angle;
    },
    dispose() {
      scene.children.forEach((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      const shapes = new Set(
        [...batches.values()].flatMap((g) => [...g.keys()]),
      );
      shapes.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      maps.forEach((m) => m.dispose());
      scene.clear();
    },
  };
}
