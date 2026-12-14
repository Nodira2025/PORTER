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
  Utensils,
  Martini,
} from "lucide-react";
import { useStore } from "../store";
import { stops } from "./stops";
import type { startTour } from "./scene";
import "./tour.css";

export const spaces = [
  "view-0.webp",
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
  const current = Math.max(0, i);
  const [mode, setMode] = useState<"loading" | "ready" | "unsupported">(
    "loading",
  );
  const [pictures, setPictures] = useState(false);
  const showPhoto = pictures || mode !== "ready";
  const screen = useRef<HTMLCanvasElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  const controller = useRef<ReturnType<typeof startTour> | null>(null);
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
    if (n === current) {
      controller.current?.move(n);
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
    target.current = current;
    controller.current?.move(current, pictures);
  }, [current, pictures]);
  useEffect(() => {
    let alive = true;
    const failed = () => {
      if (!alive) return;
      setMode("unsupported");
      controller.current?.dispose();
      controller.current = null;
    };
    Promise.all([
      import("./scene"),
      document.fonts.load('32px "Alfa Slab One"').catch(() => {}),
      document.fonts.load("32px Anton").catch(() => {}),
    ])
      .then(([scene]) => {
        if (alive)
          controller.current = scene.startTour(
            screen.current!,
            entry.current!,
            target.current,
            () => setMode("ready"),
            failed,
          );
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
          if (showPhoto) change(current - 1);
          else controller.current?.look(0.14, 0);
          break;
        case "ArrowRight":
        case "d":
          if (showPhoto) change(current + 1);
          else controller.current?.look(-0.14, 0);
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
    <main className="walk" id="main">
      <div className={"walk-world" + (showPhoto ? " is-still" : "")}>
        <canvas
          aria-label="Recorrido 3D por Porter. Arrastrá para mirar. Usá las flechas arriba y abajo para cambiar de sector y las laterales para girar."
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
          className="walk-view"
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
              <Move size={16} /> Arrastrá para mirar alrededor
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
    </main>
  );
}
