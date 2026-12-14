import { PerspectiveCamera, Scene, WebGLRenderer, Vector3 } from "three";
import { aisleX, stops, travelFraction, wrap } from "./stops";
import { buildHouse } from "./model";

export function startTour(
  canvas: HTMLCanvasElement,
  hotspot: HTMLElement,
  initial: number,
  onReady: () => void,
  onFailure: () => void,
) {
  const scene = new Scene();
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const camera = new PerspectiveCamera(59, 1, 0.048, 90);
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
  let frame = 0,
    disposed = false,
    shown = false;
  let pending: { index: number; instant: boolean } | undefined;
  let idleScale = 1,
    movingScale = 0.6;
  let animation: {
    start: number;
    duration: number;
    fromZ: number;
    fromYaw: number;
    fromPitch: number;
  } | null = null;
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(render);
  }
  function render(now: number) {
    frame = 0;
    if (disposed || !shown) return;
    const target = stops[index];
    let step = 0;
    if (animation) {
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
    const distance = Math.min(1, Math.max(0, (z - 2) / 10.5));
    const outside = distance * distance * (3 - 2 * distance);
    const portrait = Math.max(0, Math.min(1, (1.1 - camera.aspect) / 0.69));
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
      aisleX(z),
      1.63 + outside * 0.38 + step,
      z + outside * portrait * 4.6,
    );
    camera.rotation.set(
      pitch - outside * portrait * 0.105,
      yaw + portrait * (0.03 * outside + 0.256 * saloon),
      0,
      "YXZ",
    );
    try {
      const scale = animation || drag ? movingScale : idleScale;
      if (renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
      house.update(z);
      renderer.render(scene, camera);
    } catch {
      onFailure();
      return;
    }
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
    idleScale = Math.min(devicePixelRatio, 1.8, Math.sqrt(1900000 / (w * h)));
    movingScale = Math.min(idleScale, Math.sqrt(540000 / (w * h)));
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
      schedule();
      onReady();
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
    if (animation) return;
    yaw = wrap(yaw + dx);
    pitch = Math.max(-0.96, Math.min(0.9, pitch + dy));
    schedule();
  }
  let drag: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  const pan = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const speed =
      1.65 / Math.max(320, Math.min(canvas.clientWidth, canvas.clientHeight));
    look((e.clientX - drag.x) * speed, (e.clientY - drag.y) * speed);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const release = () => {
    drag = null;
    schedule();
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", pan);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("webglcontextlost", onFailure);
  return {
    move,
    look,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", pan);
      canvas.removeEventListener("lostpointercapture", release);
      canvas.removeEventListener("webglcontextlost", onFailure);
      house.dispose();
      renderer.dispose();
    },
  };
}
