import * as T from "three";

// Architectural interpretation. Units are nominal metres, not survey data.
export function buildHouse(scene: T.Scene, repaint: () => void) {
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
      loader
        .loadAsync("/assets/" + file)
        .then((texture) => {
          map.image = texture.image;
          map.needsUpdate = true;
          repaint();
        })
        .catch(() => {}),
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
  const matte = (color: string, map?: T.Texture) =>
    new T.MeshLambertMaterial({ color, ...(map ? { map } : {}) });
  const lit = (color: string, map?: T.Texture) =>
    new T.MeshBasicMaterial({ color, ...(map ? { map } : {}) });
  const wall = (id: number, u: number, v: number, col = "#ffffff") =>
    matte(col, photo("brew/wall-" + id + ".webp", u, v));
  const black = matte("#1a1b1d"),
    steel = matte("#3e403e"),
    gold = matte("#d08b4d"),
    white = matte("#fff2d9"),
    red = matte("#922d21"),
    green = matte("#225044");
  const brass = new T.MeshPhongMaterial({
    color: "#d8873f",
    specular: "#ffe8bb",
    shininess: 45,
  });
  const brick = wall(0, 5, 1.4),
    wood = wall(1, 1, 1),
    plank = wall(1, 2, 1),
    plaster = wall(2, 1, 1, "#aae5d4"),
    pavement = wall(3, 5, 1);
  const pearl = lit("#fff7d8"),
    amber = lit("#ffc265"),
    turquoise = lit("#68ffea"),
    pink = lit("#ff5782");
  const cube = new T.BoxGeometry(),
    cyl = new T.CylinderGeometry(1, 1, 1, 16),
    cone = new T.CylinderGeometry(0.24, 1, 1, 18);
  const leaf = new T.IcosahedronGeometry(1, 0),
    quad = new T.PlaneGeometry();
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
    add(cyl, m, x, y, z, r, h, r, 0, rz, rx);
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
  const bloom = new T.SpriteMaterial({
    map: glowMap,
    blending: T.AdditiveBlending,
    color: "#ffab54",
    opacity: 0.63,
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
    opacity: 0.34,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  function halo(x: number, y: number, z: number, s: number) {
    const bulb = new T.Sprite(bloom);
    bulb.position.set(x, y, z);
    bulb.scale.set(s, s, 1);
    scene.add(bulb);
  }
  function shadow(x: number, z: number, w: number, d: number, y = 0.008) {
    panel(shade, x, y, z, w, d, 0, -pi / 2);
  }
  function pendant(x: number, z: number, y: number, ceiling = 4.25) {
    tube(black, x, (y + ceiling) / 2, z, 0.012, ceiling - y);
    add(cone, black, x, y + 0.14, z, 0.275, 0.23, 0.275);
    tube(gold, x, y + 0.028, z, 0.275, 0.021);
    tube(pearl, x, y, z, 0.103, 0.085);
    halo(x, y - 0.04, z, 1.04);
  }
  function sign(
    str: string,
    color: string = "#fff1cd",
    bg = "",
    neon = false,
    sub = "",
  ) {
    const tex = art(1024, 256, (c) => {
      if (bg) {
        c.fillStyle = bg;
        c.fillRect(0, 0, 1024, 256);
      }
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.fillStyle = neon ? "#fff1df" : color;
      c.shadowColor = neon ? color : "#000";
      c.shadowBlur = neon ? 32 : 2;
      c.font = neon
        ? "italic bold 172px Georgia"
        : "164px 'Alfa Slab One', Georgia, serif";
      if (neon) {
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.strokeText(str, 512, 138, 970);
        c.shadowBlur = 13;
        c.strokeText(str, 512, 138, 970);
      }
      c.fillText(str, 512, sub ? 108 : 138, 970);
      if (sub) {
        c.font = "bold 34px sans-serif";
        c.fillText(sub, 512, 219, 945);
      }
    });
    const m = lit("#ffffff", tex);
    m.transparent = true;
    m.depthWrite = false;
    return m;
  }
  function light(
    x: number,
    y: number,
    z: number,
    power: number,
    span: number,
    tint = "#ffb268",
  ) {
    const l = new T.PointLight(tint, power, span, 1.65);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const sky = lit(
    "#ffffff",
    art(8, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#030519");
      g.addColorStop(0.46, "#293c61");
      g.addColorStop(0.51, "#997770");
      g.addColorStop(1, "#161827");
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 512);
    }),
  );
  sky.side = T.BackSide;
  sky.fog = false;
  add(new T.SphereGeometry(1, 36, 24), sky, 0, 0, 0, 62, 62, 62);
  scene.fog = new T.FogExp2("#241c1f", 0.023);
  scene.add(new T.HemisphereLight(0xffecd6, 0xb2918a, 1.08));
  const moon = new T.DirectionalLight(0xffecce, 1.18);
  moon.position.set(4, 7, 7);
  scene.add(moon);
  light(3.9, 2.7, 0.88, 9, 6);
  light(-2, 4.6, 1.6, 12, 7);
  light(3.9, 2.75, -6.8, 11, 9);
  light(-1.25, 2.55, -7.4, 14, 8, "#ffcc81");
  light(-3.6, 2.8, -13.4, 12, 6, "#ff6354");
  light(0, 3, -22.8, 17, 9);
  // Street and open doorway
  box(pavement, 0, -0.105, 1.25, 36, 0.2, 3.6);
  box(steel, 0, -0.26, 12, 38, 0.25, 20);
  box(steel, 0, -0.06, 3.09, 36, 0.14, 0.1);
  const windows = lit("#d49c62");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (9.1 + i * 6.2);
      const h = [5.35, 8.8, 6.35][i];
      box(i === 0 ? brick : plaster, x, h / 2, -4, 6.2, h, 7.7);
      box(black, x, 3, -0.02, 6.2, 0.25, 0.52);
      for (let row = 0; row < Math.floor(h / 2.22); row++)
        for (const dx of [-1.7, 0, 1.7]) {
          box(black, x + dx, 1.42 + 2.44 * row, -0.12, 1.32, 1.8, 0.18);
          box(
            random() > 0.77 ? windows : steel,
            x + dx,
            1.42 + 2.44 * row,
            -0.02,
            1.1,
            1.51,
            0.05,
          );
          box(black, x + dx, 1.42 + 2.44 * row, 0.015, 0.07, 1.55, 0.06);
        }
    }
  }
  for (let i = -3; i < 4; i++) {
    const h = 5 + random() * 6;
    box(plaster, 6 * i, h / 2, 26, 6, h, 4);
    for (let k = -1; k <= 1; k++)
      for (let y = 1.5; y < h - 1; y += 2.3)
        box(
          random() > 0.62 ? windows : black,
          6 * i + 1.5 * k,
          y,
          23.98,
          0.97,
          1.34,
          0.1,
        );
  }
  const leaves = ["#19352a", "#346034", "#597439", "#163d31"].map((c) =>
    matte(c),
  );
  for (const x of [-7.05, 7.5]) {
    tube(wood, x, 2.1, 2, 0.21, 4.2);
    for (let i = 0; i < 95; i++) {
      add(
        leaf,
        leaves[i % 4],
        x + random() * 3.6 - 1.8,
        3.45 + random() * 2.85,
        2 + random() * 2 - 1,
        0.52,
        0.66,
        0.7,
        i,
        i * 0.1,
      );
    }
    shadow(x, 2, 4, 2);
  }
  box(plaster, -2.15, 1.86, -0.22, 7.7, 3.72, 0.44);
  box(plaster, -5.96, 3, -0.15, 0.26, 6, 0.3);
  box(plaster, 0, 5.8, -0.1, 12.2, 0.49, 0.41);
  box(plaster, 2.36, 2.85, -0.15, 1.48, 5.7, 0.4);
  box(plaster, 5.35, 2.85, -0.15, 1.36, 5.7, 0.4);
  box(plaster, 3.86, 4.2, -0.15, 1.8, 3, 0.4);
  box(black, -2.08, 1.85, 0, 7.4, 3.66, 0.09);
  panel(
    matte("#ffebd1", photo("brew/mural.webp")),
    -2.08,
    1.84,
    0.058,
    7.26,
    3.55,
  );
  for (const y of [3.67, 4.12, 5.51])
    box(black, -2.1, y, 0.05, 7.65, 0.066, 0.15);
  for (let x = -5.65; x < 1.64; x += 1.19)
    box(black, x, 4.63, -0.12, 0.046, 1.9, 0.09);
  panel(sign("PORTER"), -2.1, 4.86, 0.14, 7.38, 1.71);
  // Brewery crest
  const crest = art(384, 474, (c) => {
    c.lineWidth = 22;
    c.strokeStyle = "#ae794c";
    c.fillStyle = "#f8dfab";
    c.beginPath();
    c.moveTo(24, 62);
    c.quadraticCurveTo(192, -18, 360, 62);
    c.lineTo(346, 244);
    c.quadraticCurveTo(332, 378, 192, 450);
    c.quadraticCurveTo(52, 378, 38, 244);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#38251c";
    c.textAlign = "center";
    c.font = "italic bold 320px Georgia";
    c.fillText("P", 180, 320);
    c.font = "bold 25px sans-serif";
    c.fillText("★   ★   ★", 192, 95);
  });
  const badge = matte("#ffffff", crest);
  badge.alphaTest = 0.5;
  panel(badge, 3.9, 4.42, 0.14, 1.48, 1.88);
  box(black, 3.88, 2.83, 0.55, 2.41, 0.46, 1.32);
  panel(sign("BREW HOUSE"), 3.87, 2.86, 1.222, 2.26, 0.41);
  for (let i = 0; i < 20; i++)
    box(gold, 2.8 + i * 0.113, 2.61, 1.22, 0.048, 0.048, 0.02, 0, 0.78);
  for (const x of [3.07, 4.7]) {
    box(black, x, 1.3, 0.01, 0.12, 2.6, 0.34);
    box(amber, x, 1.37, 0.19, 0.024, 2.44, 0.024);
  }
  box(black, 2.33, 1.39, 0.04, 0.75, 1.96, 0.09);
  panel(sign("749"), 2.33, 2.57, 0.06, 0.67, 0.32);
  panel(
    matte("#ffefcd", photo("brew/bar-10.webp")),
    2.33,
    1.39,
    0.09,
    0.72,
    1.37,
  );
  for (const x of [-5, -2, 0.86, 3.9]) {
    box(black, x, 6.04, 0.39, 0.04, 0.05, 0.9);
    tube(black, x, 6, 0.8, 0.12, 0.17);
    tube(pearl, x, 5.9, 0.8, 0.1, 0.034);
    halo(x, 5.84, 0.8, 0.53);
  }
  // Structural shell, open trusses and copper lines
  box(wall(1, 5, 7), 0, -0.08, -8.2, 12, 0.16, 16.4);
  box(black, 0, 4.52, -8.35, 12, 0.16, 15.55);
  for (const x of [-6, 6]) {
    box(brick, x, 2.25, -8, 0.18, 4.5, 16);
    box(plaster, x, 1.88, -20.9, 0.22, 3.8, 9.9);
    box(wood, x * 0.974, 0.69, -8, 0.22, 1.4, 16);
  }
  for (const x of [-2.66, 4.76])
    box(brick, x, 2.2, -16, x < 0 ? 6.68 : 2.5, 4.4, 0.24);
  box(black, 2.1, 3.77, -16, 3, 1.46, 0.28);
  for (let z = -0.74; z > -16; z -= 2.45) {
    box(black, 0, 4.14, z, 12, 0.34, 0.19);
    box(steel, 0, 3.96, z, 12, 0.045, 0.31);
    for (const x of [-5.77, 5.77]) box(black, x, 2, z, 0.16, 4, 0.16);
    for (let k = -3; k <= 3; k++)
      if (z + 0.3 * k < -0.2)
        box(wood, 0, 4.39, z + 0.3 * k, 11.8, 0.08, 0.105);
  }
  for (const x of [-4.5, -4.22, -0.55, 1.95, 2.16, 2.35, 5.32]) {
    tube(brass, x, 3.81, -8.2, 0.053, 15, 0, pi / 2);
  }
  const posterColors = ["#b02d20", "#c59139", "#225549", "#19201e"];
  [
    "IPA",
    "STOUT",
    "RED",
    "PORTER",
    "APA",
    "LAGER",
    "HOPS",
    "ALE",
    "BIRRA",
    "MALTA",
    "PINTA",
    "SALUD",
  ].forEach((text, i) => {
    const z = -1.7 - 1.16 * i;
    const texture = art(320, 486, (c) => {
      c.fillStyle = posterColors[i % 4];
      c.fillRect(0, 0, 320, 486);
      c.strokeStyle = c.fillStyle = "#ffe0a3";
      c.lineWidth = 5;
      c.strokeRect(13, 13, 294, 460);
      c.textAlign = "center";
      c.font = "bold 22px Georgia";
      c.fillText("★   P O R T E R   ★", 160, 62);
      c.font = "100px Anton, Impact, sans-serif";
      c.fillText(text, 160, 190, 244);
      c.beginPath();
      c.arc(160, 298, 81, 0, pi * 2);
      c.fill();
      c.fillStyle = posterColors[i % 4];
      c.font = "bold italic 146px Georgia";
      c.fillText("P", 146, 349);
      c.fillStyle = "#ffe0a3";
      c.font = "bold 26px Georgia";
      c.fillText("BREW HOUSE", 160, 438);
    });
    box(black, 5.65, 2.48, z, 0.06, 1.5, 0.97);
    panel(lit("#ffe2bf", texture), 5.61, 2.48, z, 0.9, 1.41, -pi / 2);
  });
  function pint(x: number, y: number, z: number) {
    tube(white, x, y + 0.007, z, 0.085, 0.014);
    tube(gold, x, y + 0.019, z, 0.056, 0.015);
    tube(brass, x, y + 0.105, z, 0.056, 0.15);
    tube(amber, x, y + 0.144, z, 0.058, 0.06);
    tube(pearl, x, y + 0.19, z, 0.062, 0.026);
    tube(white, x, y + 0.07, z, 0.057, 0.023);
  }
  function bench(x: number, z: number, long: number) {
    box(wood, x, 0.46, z, 0.45, 0.11, long);
    for (const k of [-1, 1])
      box(black, x, 0.22, z + k * (long / 2 - 0.2), 0.34, 0.44, 0.082);
    shadow(x, z, 1.06, long + 0.48);
  }
  function table(x: number, z: number, len: number) {
    shadow(x, z, 2.42, len + 0.74);
    box(plank, x, 0.83, z, 1.06, 0.09, len);
    for (const k of [-1, 1])
      for (const s of [-1, 1])
        box(
          black,
          x + 0.39 * k,
          0.41,
          z + s * (len / 2 - 0.19),
          0.08,
          0.8,
          0.08,
        );
    pint(x + 0.29, 0.882, z + 0.26);
    pint(x - 0.26, 0.882, z - 0.24);
    box(black, x, 0.963, z, 0.18, 0.18, 0.075);
    box(white, x, 1.06, z, 0.16, 0.038, 0.044);
    panel(pool, x, 0.88, z, 1.05, len, 0, -pi / 2);
  }
  for (let i = 0; i < 5; i++) {
    const z = -4.05 - i * 2.45;
    table(4.42, z, 2.12);
    bench(5.26, z, 2.12);
    bench(3.56, z, 2.12);
    pendant(4.48, z, 2.51);
  }
  // Island bar and backlit bottle rack
  shadow(-2.65, -7.37, 6, 10.54);
  box(wood, -2.56, 0.52, -7.48, 3.72, 1.04, 7.13);
  box(plank, -2.56, 1.075, -7.48, 4.04, 0.13, 7.51);
  box(brass, -0.674, 0.48, -7.48, 0.05, 0.66, 6.88);
  box(amber, -0.675, 0.95, -7.48, 0.08, 0.045, 6.93);
  box(amber, -2.56, 0.95, -3.9, 3.69, 0.052, 0.06);
  box(black, -2.7, 2.38, -7.52, 0.68, 2.61, 4.72);
  panel(
    lit("#fff7dd", photo("brew/shelf.webp")),
    -2.344,
    2.34,
    -7.52,
    4.42,
    2.19,
    pi / 2,
  );
  for (const z of [-9.78, -8.26, -6.78, -5.26])
    box(brass, -2.319, 2.35, z, 0.04, 2.33, 0.042);
  for (const y of [1.19, 3.49]) box(amber, -2.32, y, -7.51, 0.042, 0.026, 4.54);
  for (let i = 0; i < 6; i++) {
    const z = -4.49 - 1.174 * i;
    tube(black, 0.08, 0.42, z, 0.053, 0.72);
    tube(black, 0.08, 0.07, z, 0.245, 0.091);
    tube(brass, 0.08, 0.32, z, 0.144, 0.025);
    tube(wood, 0.08, 0.785, z, 0.23, 0.099);
    shadow(0.08, z, 1.25, 1.25);
    if (i % 2 === 0) {
      pint(-0.85, 1.15, z);
      pendant(-0.71, z, 2.96);
    } else {
      tube(brass, -1.29, 1.4, z, 0.06, 0.51);
      tube(brass, -1.174, 1.61, z, 0.05, 0.29, pi / 2);
      tube(black, -1.06, 1.67, z, 0.026, 0.34);
      tube(pearl, -1.06, 1.88, z, 0.052, 0.16);
    }
  }
  panel(
    sign("PORTER", "#ffdea6", "#10211d", false, "B R E W    H O U S E"),
    -2.7,
    2.25,
    -5.14,
    1.72,
    0.65,
  );
  // Bottles, chalkboard, glasses and overhead shelving along the service wall.
  const bottleMats = [green, red, brass, steel];
  for (const y of [1.24, 1.72, 2.2, 2.68]) {
    box(wood, -5.51, y, -6.2, 0.48, 0.072, 8.2);
    box(amber, -5.31, y - 0.037, -6.2, 0.034, 0.023, 8.2);
    for (let n = 0; n < 42; n++) {
      const z = -2.27 - n * 0.19;
      const m = bottleMats[Math.floor(random() * 4)];
      tube(m, -5.47, y + 0.157, z, 0.062, 0.241);
      tube(m, -5.47, y + 0.31, z, 0.027, 0.122);
      tube(white, -5.47, y + 0.15, z, 0.064, 0.082);
    }
  }
  box(black, -3.98, 2.16, -0.63, 2.78, 2.13, 0.19);
  for (const [i, s] of ["BIRRA", "IPA  ·  APA", "STOUT", "LAGER"].entries()) {
    panel(
      sign(s, i === 0 ? "#ffb458" : "#feead1"),
      -3.98,
      2.87 - i * 0.47,
      -0.741,
      2.5,
      0.42,
      pi,
    );
  }
  for (const z of [-6.68, -8.85]) {
    for (let n = 0; n < 4; n++)
      tube(white, -1.02, 1.217, z + n * 0.154, 0.05, 0.145);
  }
  // Stage, neon, kit, microphone and speakers
  box(wood, -3.84, 0.18, -13.5, 4, 0.36, 4.6);
  box(black, -5.62, 2.25, -13.5, 0.26, 4.3, 4.67);
  panel(
    sign("PORTER", "#ff962f", "", true),
    -5.465,
    2.985,
    -13.5,
    3.96,
    1.15,
    pi / 2,
  );
  for (const x of [-4.18, -3.12, -2.06]) {
    box(black, x, 2.1, -15.82, 0.92, 1.58, 0.1);
    panel(
      sign(x === -3.12 ? "EN" : "★", "#fcefba"),
      x,
      2.46,
      -15.749,
      0.82,
      0.56,
    );
    panel(
      sign(x === -3.12 ? "VIVO" : "♫", "#f5af63"),
      x,
      1.83,
      -15.749,
      0.85,
      0.52,
    );
  }
  for (const y of [2.4, 3.57]) box(pink, -5.43, y, -13.5, 0.024, 0.028, 4.18);
  for (const z of [-15.3, -11.7]) {
    box(black, -3.48, 1.07, z, 0.61, 1.42, 0.74);
    for (const y of [0.75, 1.4]) {
      tube(steel, -3.159, y, z, 0.285, 0.04, pi / 2);
      tube(black, -3.134, y, z, 0.16, 0.04, pi / 2);
    }
    pendant(-3.27, z, 3.06);
  }
  tube(red, -4.04, 0.91, -13.5, 0.57, 0.75, pi / 2);
  tube(white, -3.654, 0.91, -13.5, 0.54, 0.044, pi / 2);
  panel(sign("PORTER", "#211813"), -3.625, 0.92, -13.5, 0.91, 0.28, pi / 2);
  for (const k of [-1, 1]) {
    tube(red, -4.14, 1.55, -13.5 + k * 0.38, 0.29, 0.42);
    tube(white, -4.14, 1.77, -13.5 + k * 0.38, 0.299, 0.03);
    tube(steel, -4.37, 1.21, -13.5 + k * 1.04, 0.023, 1.76);
    add(
      cone,
      brass,
      -4.37,
      2.05,
      -13.5 + k * 1.04,
      0.424,
      0.058,
      0.424,
      0,
      k * 0.17,
    );
  }
  tube(steel, -2.49, 1.17, -12.78, 0.024, 1.63);
  tube(black, -2.49, 0.39, -12.78, 0.18, 0.056);
  tube(black, -2.49, 2, -12.78, 0.05, 0.25, 1.34);
  panel(
    matte("#ffffff", photo("porter-live.jpg")),
    5.61,
    2.51,
    -14.98,
    1.41,
    1.58,
    -pi / 2,
  );
  // Patio and hanging lights
  box(pavement, 0, -0.089, -21, 12, 0.17, 10);
  box(brick, 0, 2.16, -25.83, 12, 4.33, 0.23);
  box(black, 0.5, 2.34, -25.65, 4.99, 1.84, 0.14);
  for (const y of [3.26, 1.43])
    box(turquoise, 0.5, y, -25.56, 4.97, 0.02, 0.035);
  panel(sign("PORTER", "#ff5386", "", true), 0.5, 2.55, -25.55, 4.79, 1.24);
  panel(sign("B R E W   H O U S E", "#63ffde"), 0.5, 1.88, -25.54, 2.56, 0.4);
  for (const z of [-19.3, -22.8])
    for (const x of [-3.14, 4.13]) {
      table(x, z, 2.94);
      bench(x - 0.94, z, 2.94);
      bench(x + 0.94, z, 2.94);
    }
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j <= 16; j++) {
      const x = -6 + j * 0.75,
        z = -18 - 2.74 * i + x * (i === 1 ? -0.22 : 0.22);
      const y = 3.35 + 0.034 * x * x;
      box(
        black,
        x,
        y,
        z,
        0.78,
        0.022,
        0.024,
        i === 1 ? 0.215 : -0.215,
        0.068 * x,
      );
      tube(black, x, y - 0.075, z, 0.03, 0.145);
      tube(pearl, x, y - 0.175, z, 0.056, 0.099);
      if (j % 2 === 0) halo(x, y - 0.202, z, 0.52);
    }
  }
  for (let i = 0; i < 220; i++) {
    const x = random() * 12 - 6;
    add(
      leaf,
      leaves[i % 4],
      x,
      4.13 - random() * (Math.abs(x - 0.5) > 2.69 ? 3.3 : 0.75),
      -25.47,
      0.29,
      0.36,
      0.28,
      i,
      i,
    );
  }
  for (const x of [-2.95, 5.15]) {
    const z = -24.56;
    for (let j = 0; j < 19; j++)
      tube(wood, x, 0.12 + j * 0.23, z, 0.23 - j * 0.004, 0.237);
    for (let j = 0; j < 15; j++) {
      const a = j * 0.419,
        slope = random() * 0.94;
      for (let s = 1; s <= 7; s++) {
        const d = s * 0.32,
          y = 4.32 + d * slope - d * d * 0.32;
        add(
          leaf,
          leaves[(s + j) % 4],
          x + Math.cos(a) * d,
          y,
          z - Math.sin(a) * d,
          0.56,
          0.074,
          0.35 - s * 0.034,
          a,
          slope - d * 0.64,
        );
      }
    }
  }
  for (let n = 0; n < 30; n++) {
    const x = -5.6 + random() * 11.2,
      z = -25.06 + random() * 0.53;
    for (let b = 0; b < 9; b++) {
      add(
        leaf,
        leaves[(n + b) % 4],
        x,
        0.42,
        z,
        0.1,
        0.39 + random() * 0.47,
        0.115,
        b * 5,
        b * 0.49,
      );
    }
  }
  // Local pools of light keep the scene responsive without real-time shadows.
  for (const z of [-4, -6.5, -9, -11.5, -14]) {
    panel(pool, 5.57, 2.6, z, 1.85, 2.6, -pi / 2);
    panel(pool, 3.1, 0.014, z, 3.5, 3.6, 0, -pi / 2);
  }
  for (const z of [-4.1, -6.55, -9.02, -10.72])
    panel(pool, -0.56, 0.014, z, 3.1, 3.9, 0, -pi / 2);
  for (const x of [-5, -2, 0.86, 3.9]) panel(pool, x, 5.64, 0.166, 2.6, 4.3);
  for (const [m, group] of batches) {
    materials.add(m);
    for (const [shape, matrices] of group) {
      const mesh = new T.InstancedMesh(shape, m, matrices.length);
      if (m === sky) mesh.renderOrder = 100;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      scene.add(mesh);
    }
  }
  return {
    ready: Promise.all(loaded),
    dispose() {
      scene.children.forEach((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
      });
      const shapes = new Set(
        [...batches.values()].flatMap((g) => [...g.keys()]),
      );
      shapes.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      bloom.dispose();
      maps.forEach((m) => m.dispose());
      scene.clear();
    },
  };
}
