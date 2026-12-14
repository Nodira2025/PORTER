import { afterEach, describe, expect, it, vi } from "vitest";
import { walkControls } from "./controls";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function visitor() {
  let now = 500;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 900,
    clientHeight: 600,
    setPointerCapture: vi.fn(),
  }) as unknown as HTMLCanvasElement;
  const start = vi.fn(),
    pan = vi.fn();
  const pad = walkControls(canvas, start, pan, vi.fn());
  pad.enable(true);
  return {
    pad,
    start,
    pan,
    key(key: string, down = true) {
      window.dispatchEvent(
        Object.assign(new Event(down ? "keydown" : "keyup"), { key }),
      );
    },
    pointer(type: string, x: number, id = 1) {
      canvas.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId: id,
          button: 0,
          clientX: x,
          clientY: 42,
        }),
      );
    },
    tick(ms: number) {
      now += ms;
    },
    read() {
      return pad.read(now);
    },
  };
}

describe("Controles de caminata", () => {
  it("integra cada tramo hasta soltar la tecla, incluso entre dos cuadros", () => {
    const v = visitor();
    v.key("W");
    v.tick(250);
    const first = v.read();
    v.tick(350);
    v.key("w", false);
    v.tick(400);
    const last = v.read();
    expect(first.forward + last.forward).toBeCloseTo(2.15 * 0.6);
    expect(last.active).toBe(false);
    expect(v.read().forward).toBe(0);
    expect(v.start).toHaveBeenCalledOnce();
  });

  it("cambia de dirección, permite girar y limita la velocidad diagonal", () => {
    const v = visitor();
    v.key("ArrowUp");
    v.key("d");
    v.tick(1000);
    const { dx, forward } = v.read();
    expect(dx).toBeCloseTo(forward);
    expect(Math.hypot(dx, forward)).toBeCloseTo(2.15);
    v.key("ArrowUp", false);
    v.key("d", false);
    v.key("s");
    v.key("ArrowRight");
    v.tick(500);
    expect(v.read()).toMatchObject({ dx: 0, forward: -1.075, angle: -0.81 });
  });

  it("admite mirar y caminar al mismo tiempo y suelta el puntero correcto", () => {
    const v = visitor();
    v.pad.stick(-0.5, 0.5);
    v.pointer("pointerdown", 32);
    v.pointer("pointermove", 45, 2);
    v.pointer("pointermove", 52);
    v.tick(400);
    expect(v.read()).toMatchObject({
      dx: -0.43,
      forward: 0.43,
      dragging: true,
    });
    v.pointer("lostpointercapture", 52);
    v.pointer("pointermove", 64);
    v.pad.stick(0, 0);
    expect(v.pan).toHaveBeenCalledOnce();
    expect(v.read()).toMatchObject({ dragging: false, active: false });
  });

  it("descarta las entradas pendientes al perder foco, volver a la guía o abrir la galería", () => {
    const v = visitor();
    for (const stop of [
      () => window.dispatchEvent(new Event("blur")),
      () => document.dispatchEvent(new Event("visibilitychange")),
      v.pad.clear,
      () => v.pad.enable(false),
    ]) {
      v.key("w");
      v.pad.stick(1, 0);
      v.tick(100);
      stop();
      v.tick(100);
      expect(v.read()).toMatchObject({ active: false, dx: 0, forward: 0 });
    }
    v.key("w");
    v.pad.stick(1, 0);
    expect(v.read().active).toBe(false);
    v.pad.enable(true);
    v.pad.dispose();
    v.key("w");
    expect(v.read().active).toBe(false);
  });
});
