// Desktop and touch feed the same camera-relative movement vector.
export function walkControls(
  canvas: HTMLCanvasElement,
  start: () => void,
  panBy: (dx: number, dy: number) => void,
  schedule: () => void,
) {
  const keys = new Set<string>();
  const axes = [
    "w",
    "a",
    "s",
    "d",
    "arrowup",
    "arrowdown",
    "arrowleft",
    "arrowright",
  ];
  let sideways = 0,
    forward = 0;
  let enabled = false;
  let drag: { id: number; x: number; y: number } | undefined;
  // Integrate up to the exact release time, even between two expensive
  // renders. Keys and the pad always share a single speed limit.
  let last = 0,
    dx = 0,
    dz = 0,
    turn = 0;
  const downSince = new Map<string, number>();
  const held = (k: string) => Number(keys.has(k));
  function accumulate(now: number) {
    const dt = Math.min(1000, Math.max(0, now - last)) / 1000;
    last = Math.max(last, now);
    const x = sideways + held("d") - held("a");
    const up =
      forward + held("w") + held("arrowup") - held("s") - held("arrowdown");
    const scale = (2.15 * dt) / Math.max(1, Math.hypot(x, up));
    dx += x * scale;
    dz += up * scale;
    turn += (held("arrowleft") - held("arrowright")) * 1.62 * dt;
  }
  function clear() {
    keys.clear();
    downSince.clear();
    last = dx = dz = turn = sideways = forward = 0;
    drag = undefined;
    schedule();
  }
  function keyDown(e: KeyboardEvent) {
    if (!enabled || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    const key = e.key.toLowerCase();
    if (!axes.includes(key)) return;
    e.preventDefault();
    if (keys.has(key) || e.repeat) return;
    start();
    const now = performance.now();
    accumulate(now);
    keys.add(key);
    downSince.set(key, now);
    schedule();
  }
  function keyUp(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (!keys.has(k)) return;
    const now = performance.now();
    accumulate(now);
    const tap = Math.max(0, 70 - (now - downSince.get(k)!));
    if (tap > 0 && keys.size === 1 && !(forward || sideways)) {
      last -= tap;
      accumulate(now);
    }
    keys.delete(k);
    downSince.delete(k);
    schedule();
  }
  function stick(x: number, up: number) {
    if (!enabled) return;
    accumulate(performance.now());
    sideways = x;
    forward = up;
    if (x || up) start();
    schedule();
  }
  const down = (e: PointerEvent) => {
    if (!enabled || drag || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  const pan = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    const speed =
      1.65 / Math.max(320, Math.min(canvas.clientWidth, canvas.clientHeight));
    panBy((e.clientX - drag.x) * speed, (e.clientY - drag.y) * speed);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const release = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) {
      drag = undefined;
      schedule();
    }
  };
  const events = new AbortController();
  const { signal } = events;
  window.addEventListener("keydown", keyDown, { signal });
  window.addEventListener("keyup", keyUp, { signal });
  window.addEventListener("blur", clear, { signal });
  document.addEventListener("visibilitychange", clear, { signal });
  canvas.addEventListener("pointerdown", down, { signal });
  canvas.addEventListener("pointermove", pan, { signal });
  canvas.addEventListener("lostpointercapture", release, { signal });
  return {
    stick,
    clear,
    enable(active: boolean) {
      enabled = active;
      if (!active) clear();
    },
    read(now: number) {
      accumulate(now);
      const active = !!(keys.size || sideways || forward);
      if (active) schedule();
      const result = { dx, forward: dz, angle: turn, active, dragging: !!drag };
      dx = dz = turn = 0;
      return result;
    },
    dispose() {
      events.abort();
    },
  };
}
