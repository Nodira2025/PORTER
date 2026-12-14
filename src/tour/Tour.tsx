import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Focus,
  Images,
  Move,
  Footprints,
  Compass,
  MapPin,
  ChevronUp,
  ChevronDown,
  Utensils,
  Martini,
} from "lucide-react";
import { useStore } from "../store";
import { stops } from "./stops";
import type { startTour } from "./scene";
import "./tour.css";

export const spaces = [
  "fachada.webp",
  "view-1.webp",
  "view-2.webp",
  "../porter-live.jpg",
  "view-3.webp",
].map((f) => "/assets/brew/" + f);
export function Tour() {
  const { path } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const i = stops.findIndex((s) => s.name === params.get("zona"));
  const selected = Math.max(0, i);
  const [sector, setSector] = useState<number | null>(null);
  const current = sector ?? selected;
  const free = sector !== null;
  const [mode, setMode] = useState<"loading" | "ready" | "unsupported">(
    "loading",
  );
  const [pictures, setPictures] = useState(false);
  const showPhoto = pictures || mode !== "ready";
  const screen = useRef<HTMLCanvasElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const controller = useRef<ReturnType<typeof startTour> | null>(null);
  const initial = useRef(current);
  const target = useRef(current);
  const stop = stops[current];
  const menu = path(
    "/carta" +
      (stop.filter ? "?categoria=" + encodeURIComponent(stop.filter) : ""),
  );
  const hint = [
    "Entrar por la puerta al salón",
    "Acercarse a la barra",
    "Explorar la coctelería",
    "Ver música en vivo en la galería",
    "Ver platos para compartir",
  ][current];
  function activate() {
    if (current < 2) change(current + 1);
    else if (current === 3) setPictures(true);
    else navigate(menu);
  }
  function change(index: number) {
    const n = Math.min(stops.length - 1, Math.max(0, index));
    if (n === selected) {
      controller.current?.move(n, pictures);
      return;
    }
    setParams(
      (prev) => {
        prev.set("zona", stops[n].name);
        return prev;
      },
      { replace: true },
    );
  }
  useEffect(() => {
    target.current = selected;
    controller.current?.move(selected, pictures);
  }, [selected]);
  useEffect(() => {
    controller.current?.enable(!showPhoto);
  }, [showPhoto]);
  useEffect(() => {
    let alive = true;
    const failed = () => {
      if (!alive) return;
      setSector(null);
      setMode("unsupported");
      controller.current?.dispose();
      controller.current = null;
    };
    import("./scene")
      .then((scene) => {
        if (alive) {
          controller.current = scene.startTour(
            screen.current!,
            entry.current!,
            initial.current,
            () => setMode("ready"),
            failed,
            setSector,
          );
          controller.current.move(target.current);
        }
      })
      .catch(failed);
    return () => {
      alive = false;
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" && (pictures || free)) {
        if (pictures) setPictures(false);
        else change(current);
        e.preventDefault();
        return;
      }
      if (!showPhoto && e.key !== "Home") return;
      switch (e.key) {
        case "ArrowUp":
        case "w":
          change(current + 1);
          break;
        case "ArrowDown":
        case "s":
          change(current - 1);
          break;
        case "ArrowLeft":
        case "a":
          change(current - 1);
          break;
        case "ArrowRight":
        case "d":
          change(current + 1);
          break;
        case "Home":
          change(0);
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <main className={"walk" + (free && !showPhoto ? " walking" : "")} id="main">
      <div className={"walk-world" + (showPhoto ? " is-still" : "")}>
        <canvas
          aria-label="Recorrido 3D por Porter. Arrastrá para mirar. Caminá con W A S D o las flechas, usá las laterales para girar. Escape vuelve al recorrido guiado."
          ref={screen}
        />
        <button
          className="walk-door"
          aria-label={hint}
          title={hint}
          ref={entry}
          onClick={activate}
        >
          {
            [
              <DoorOpen />,
              <ArrowRight />,
              <Martini />,
              <Images />,
              <Utensils />,
            ][current]
          }
        </button>
      </div>
      {showPhoto && (
        <img
          className={"walk-view" + (current === 0 ? " walk-facade" : "")}
          key={stop.name}
          src={spaces[current]}
          alt={
            current === 3
              ? "Música en vivo en Porter"
              : "Recreación ilustrativa · " + stop.name
          }
        />
      )}
      <header>
        <Link className="walk-back" to={path("/")}>
          <ArrowLeft size={19} />
          <span>PORTER</span>
        </Link>
        <div>
          <b>Barrio Norte</b>
          <small>MUÑECAS 749 · TUCUMÁN</small>
        </div>
        <Link className="walk-menu" to={menu}>
          <Utensils size={16} />
          {
            [
              "La carta",
              "Burgers",
              "Ver tragos",
              "Para picar",
              "Para compartir",
            ][current]
          }
        </Link>
      </header>
      <div className="walk-controls">
        {mode === "ready" && (
          <>
            {!pictures && (
              <button
                className="walk-toggle"
                onClick={() =>
                  free ? change(current) : controller.current?.explore()
                }
                aria-pressed={free}
              >
                {free ? (
                  <>
                    <Compass size={17} /> Visita guiada
                  </>
                ) : (
                  <>
                    <Footprints size={17} /> Caminar
                  </>
                )}
              </button>
            )}
            {!pictures && !free && (
              <button
                onClick={() => change(current)}
                aria-label="Centrar la vista"
                title="Centrar la vista"
              >
                <Focus size={20} />
              </button>
            )}
            <button onClick={() => setPictures(!pictures)}>
              {pictures ? (
                <>
                  <Box size={17} /> Volver a 3D
                </>
              ) : (
                <>
                  <Images size={17} /> Galería
                </>
              )}
            </button>
          </>
        )}
      </div>
      {free && !showPhoto ? (
        <div className="walk-roam">
          <WalkingPad stick={(x, y) => controller.current?.stick(x, y)} />
          <div className="walk-wayfinding">
            <div aria-live="polite">
              <MapPin size={17} />
              <strong>{stop.name}</strong>
            </div>
            <p>
              <span>W A S D o flechas para caminar</span>
              <span>Usá el círculo para moverte</span> · Arrastrá para mirar
            </p>
          </div>
          {current === 0 && (
            <button
              className="walk-go"
              onClick={() => controller.current?.enter()}
            >
              Entrar a Porter <ArrowRight size={16} />
            </button>
          )}
        </div>
      ) : (
        <section className="walk-bottom">
          <div className="walk-intro">
            <div aria-live="polite" key={current}>
              <small>
                {mode === "loading"
                  ? "PREPARANDO 3D…"
                  : showPhoto
                    ? current === 3
                      ? "FOTO DE PORTER"
                      : "VISTA ILUSTRATIVA"
                    : "RECREACIÓN 3D"}{" "}
                · 0{current + 1} / 05
              </small>
              <h1>{stop.name}</h1>
              <p>{stop.text}</p>
            </div>
            {!showPhoto && (
              <span>
                <Move size={16} /> W A S D para caminar · Arrastrá para mirar
              </span>
            )}
            <div className="walk-actions">
              {current > 0 && (
                <button
                  onClick={() => change(current - 1)}
                  aria-label="Sector anterior"
                >
                  <ChevronLeft />
                </button>
              )}
              <button
                className="walk-go"
                onClick={() => change((current + 1) % stops.length)}
              >
                {
                  [
                    "Entrar a Porter",
                    "Ir a la barra",
                    "Ir al escenario",
                    "Ir al patio",
                    "Volver al frente",
                  ][current]
                }
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
          <nav aria-label="Espacios de Porter">
            {stops.map(({ name }, n) => (
              <button
                key={name}
                aria-current={n === current ? "step" : undefined}
                onClick={() => change(n)}
              >
                <img alt="" src={spaces[n]} />
                <span>{name}</span>
                <ChevronRight size={14} />
              </button>
            ))}
          </nav>
        </section>
      )}
    </main>
  );
}

function WalkingPad({ stick }: { stick: (x: number, up: number) => void }) {
  const pad = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);
  const output = useRef(stick);
  output.current = stick;
  function reset() {
    active.current = null;
    pad.current?.style.removeProperty("--stick-x");
    pad.current?.style.removeProperty("--stick-y");
    output.current(0, 0);
  }
  useEffect(() => {
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
      reset();
    };
  }, []);
  function point(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerId !== active.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    const length = Math.hypot(x, y);
    const scale = length < 0.042 ? 0 : 1 / Math.max(0.315, length);
    e.currentTarget.style.setProperty(
      "--stick-x",
      x * scale * r.width * 0.28 + "px",
    );
    e.currentTarget.style.setProperty(
      "--stick-y",
      y * scale * r.height * 0.28 + "px",
    );
    output.current(x * scale, -y * scale);
  }
  return (
    <div
      className="walk-pad"
      ref={pad}
      role="group"
      aria-label="Control de caminata. Arrastrá para moverte o usá W A S D."
      onPointerDown={(e) => {
        if (active.current !== null || e.button !== 0) return;
        active.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        point(e);
      }}
      onPointerMove={point}
      onLostPointerCapture={(e) => {
        if (active.current === e.pointerId) reset();
      }}
    >
      <ChevronUp />
      <ChevronRight />
      <ChevronDown />
      <ChevronLeft />
      <i>
        <Footprints size={21} />
      </i>
    </div>
  );
}
