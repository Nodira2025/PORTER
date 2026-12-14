import { PerspectiveCamera, Scene, WebGLRenderer, Vector3 } from "three";
import { aisleX, stops, travelFraction, wrap } from "./stops";
import { walkControls } from "./controls";
import { approachDoor, sectorAt, slideWalk } from "./walking";
import { buildHouse } from "./model";
import { interiorLens } from "./lens";

export function startTour(
  canvas: HTMLCanvasElement,
  hotspot: HTMLElement,
  initial: number,
  onReady: () => void,
  onFailure: () => void,
  onWalk: (sector: number | null) => void,
) {
  const scene = new Scene();
  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  const camera = new PerspectiveCamera(59, 1, 0.048, 90);
  const lens = interiorLens(renderer, camera);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Points are anchored in world space, so they follow the camera when looking around.
  const anchors = [
    new Vector3(3.85, 1.44, 0.22),
    new Vector3(-0.55, 1.57, -6.9),
    new Vector3(-0.85, 1.46, -7.55),
    new Vector3(-3.38, 1.14, -13.5),
    new Vector3(-0.52, 1.25, -23.75),
  ];
  let { z, yaw, pitch } = stops[initial],
    index = initial;
  // In free mode the pose lives in world coordinates, independent of the
  // device-specific offsets used to frame each guided stop.
  let free = false,
    x = stops[initial].x,
    walked = 0;
  let lastSector = -1;
  let frame = 0,
    disposed = false,
    shown = false;
  let pending: { index: number; instant: boolean } | undefined;
  let idleScale = 1,
    movingScale = 0.6;
  let previousFrame = 0,
    slowFrames = 0;
  let animation: {
    start: number;
    duration: number;
    fromZ: number;
    fromYaw: number;
    fromPitch: number;
    entry?: { fromX: number; porch: number };
  } | null = null;
  function fadeIn() {
    if (!reduced.matches)
      canvas.animate([{ opacity: 0.12 }, { opacity: 1 }], {
        duration: 350,
        easing: "ease-out",
      });
  }
  function portraitAmount() {
    return Math.max(0, Math.min(1, (1.1 - camera.aspect) / 0.69));
  }
  // A visitor anywhere along the sidewalk can line up with the doorway,
  // pass through it and keep walking without giving up the controls.
  function enter() {
    if (!free || z < -0.2 || animation) return;
    input.clear();
    const porch = approachDoor(x, z);
    if (reduced.matches || porch === null) {
      ({ x, z, yaw, pitch } = stops[1]);
      yaw += portraitAmount() * 0.256;
      notifySector();
      fadeIn();
    } else {
      animation = {
        start: performance.now(),
        duration: Math.min(6900, 1600 + Math.hypot(x - 3.85, z) * 320),
        entry: { fromX: x, porch },
        fromZ: z,
        fromYaw: yaw,
        fromPitch: pitch,
      };
    }
    schedule();
  }
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(render);
  }
  function notifySector() {
    const n = sectorAt(x, z);
    if (n !== lastSector) {
      lastSector = n;
      onWalk(n);
    }
  }
  function explore() {
    if (!shown || disposed) return;
    if (free) {
      animation = null;
      return;
    }
    animation = null;
    free = true;
    x = camera.position.x;
    z = camera.position.z;
    yaw = camera.rotation.y;
    pitch = camera.rotation.x;
    walked = 0;
    hotspot.hidden = true;
    notifySector();
    schedule();
  }
  const input = walkControls(canvas, explore, look, schedule);
  function render(now: number) {
    frame = 0;
    if (disposed || !shown) return;
    const target = stops[index];
    let step = 0;
    const portrait = portraitAmount();
    if (animation?.entry) {
      const { fromZ, fromYaw, fromPitch, start, duration } = animation;
      const { fromX, porch } = animation.entry;
      const end = stops[1];
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const lineUp = Math.min(1, t / 0.5);
      const ease = (v: number) => v * v * (3 - 2 * v);
      const approach = ease(lineUp);
      const entry = ease(Math.max(0, 2 * t - 1));
      z = fromZ + (porch - fromZ) * approach + (end.z - porch) * entry;
      x =
        fromX +
        (3.85 - fromX) * approach +
        (end.x - 3.85) * ease(Math.max(0, Math.min(1, (-z - 1.18) / 1.27)));
      const faceDoor = Math.atan2(x - 3.85, Math.max(0.6, z + 0.6));
      const heading =
        faceDoor + (end.yaw + 0.256 * portrait - faceDoor) * entry;
      yaw = fromYaw + wrap(heading - fromYaw) * ease(Math.min(1, t * 3));
      pitch = fromPitch + (end.pitch - fromPitch) * ease(t);
      notifySector();
      if (t === 1) animation = null;
      else schedule();
    } else if (animation) {
      const t = Math.min(
        1,
        Math.max(0, (now - animation.start) / animation.duration),
      );
      const { fromZ, fromYaw, fromPitch } = animation;
      const f = travelFraction(fromZ, target.z, t);
      z = fromZ + (target.z - fromZ) * f;
      const heading = Math.atan2(
        aisleX(z) - aisleX(Math.min(z - 2.45, 0)),
        Math.max(2.45, z + 1.45),
      );
      const turn = fromYaw + wrap(target.yaw - fromYaw) * f;
      const throughDoor =
        Math.min(1, Math.abs(target.z - fromZ) / 12) *
        Math.sin(f * Math.PI) ** 2;
      yaw = turn + wrap(heading - turn) * throughDoor;
      pitch = (fromPitch + (target.pitch - fromPitch) * f) * (1 - throughDoor);
      step = Math.sin(z * 3.75) * Math.sin(t * Math.PI) * 0.018;
      if (t >= 1) animation = null;
      else schedule();
    }
    const motion = input.read(now);
    if (free && (motion.dx || motion.forward || motion.angle)) {
      yaw = wrap(yaw + motion.angle);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const next = slideWalk(
        x,
        z,
        c * motion.dx - s * motion.forward,
        -s * motion.dx - c * motion.forward,
      );
      const travelled = Math.hypot(x - next.x, z - next.z);
      walked += travelled;
      if (!reduced.matches && travelled > 0.001)
        step = Math.sin(walked * 6) * 0.009;
      x = next.x;
      z = next.z;
      notifySector();
    }
    const distance = Math.min(1, Math.max(0, (z - 2) / 10.5));
    const outside = distance * distance * (3 - 2 * distance);
    const saloon = Math.exp(-(((z - stops[1].z) / 2.06) ** 2));
    const streetFov = Math.max(
      40,
      (2 *
        Math.atan(
          (7.25 - 0.66 * portrait) / ((12.5 + 4.6 * portrait) * camera.aspect),
        ) *
        180) /
        Math.PI,
    );
    camera.fov =
      (67 + portrait * 18) * (1 - outside) + Math.min(103, streetFov) * outside;
    camera.updateProjectionMatrix();
    camera.position.set(
      free ? x : aisleX(z),
      1.63 + outside * 0.38 + step,
      free ? z : z + outside * portrait * 4.6,
    );
    camera.rotation.set(
      free ? pitch : pitch - outside * portrait * 0.105,
      free ? yaw : yaw + portrait * (0.03 * outside + 0.256 * saloon),
      0,
      "YXZ",
    );
    try {
      const active = !!animation || motion.active || motion.dragging;
      if (active && previousFrame && now - previousFrame > 65)
        slowFrames = Math.min(8, slowFrames + 1);
      previousFrame = active ? now : 0;
      const scale = active
        ? movingScale * (slowFrames >= 4 ? 0.7 : 1)
        : idleScale;
      if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
      house.update(camera);
      lens.render(scene, active);
    } catch {
      onFailure();
      return;
    }
    if (free) return;
    const p = anchors[index].clone().project(camera);
    hotspot.hidden =
      !!animation ||
      Math.abs(p.x) > 0.83 ||
      p.y < -0.48 ||
      p.y > 0.55 ||
      p.z > 1 ||
      p.z < 0;
    hotspot.style.left = (p.x + 1) * 50 + "%";
    hotspot.style.top = (1 - p.y) * 50 + "%";
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    idleScale = Math.min(
      Math.max(devicePixelRatio, 1),
      1.7,
      Math.sqrt(1620000 / (w * h)),
    );
    movingScale = Math.min(idleScale, Math.sqrt(440000 / (w * h)));
    renderer.setSize(w, h, false);
    schedule();
  }
  const house = buildHouse(scene);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  house.ready
    .then(() => {
      if (disposed) return;
      shown = true;
      if (pending) move(pending.index, pending.instant);
      render(performance.now());
      if (!disposed) onReady();
    })
    .catch(() => {
      if (!disposed) onFailure();
    });
  function move(i: number, instant = false) {
    if (!shown) {
      pending = { index: i, instant: instant || i === initial };
      return;
    }
    index = i;
    hotspot.hidden = true;
    const s = stops[index];
    // A straight interpolation from an arbitrary table could cut through
    // the bar. Fade the view back in at the selected safe starting point.
    if (free) {
      free = false;
      input.clear();
      lastSector = -1;
      onWalk(null);
      instant = true;
      fadeIn();
    }
    if (reduced.matches || instant) {
      animation = null;
      z = s.z;
      pitch = s.pitch;
      yaw = s.yaw;
    } else {
      animation = {
        start: performance.now(),
        duration: Math.min(5750, 720 + Math.abs(s.z - z) * 263),
        fromZ: z,
        fromYaw: wrap(yaw),
        fromPitch: pitch,
      };
    }
    schedule();
  }
  function look(dx: number, dy: number) {
    if (animation && !free) return;
    if (free) animation = null;
    yaw = wrap(yaw + dx);
    pitch = Math.max(-0.96, Math.min(0.9, pitch + dy));
    schedule();
  }

  canvas.addEventListener("webglcontextlost", onFailure);
  return {
    move,
    enter,
    explore,
    stick: input.stick,
    enable: input.enable,
    dispose() {
      disposed = true;
      input.dispose();
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onFailure);
      house.dispose();
      lens.dispose();
      renderer.dispose();
    },
  };
}
