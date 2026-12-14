import { useEffect, useRef, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  ArrowUpRight,
  Shuffle,
  Search,
  Martini,
  UtensilsCrossed,
  Box,
  BookOpen,
} from "lucide-react";
import { Modal } from "./components";
import { type ReferenceProduct, MENU_SOURCE } from "./reference-menu";
import { type Product } from "./types";
import { money, safeImage } from "./domain";
import { demoImage, dishImage, normalized } from "./brew-images";
import "./tasting.css";

const key = "porter:gustos:v1";
function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set<string>(
      Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [],
    );
  } catch {
    return new Set<string>();
  }
}

type LiveDish = Product & { available: boolean };
type Dish = ReferenceProduct | LiveDish;
type TastingProps = {
  items: Dish[];
  openSheet?: (src: string) => void;
  order?: {
    add: (id: string) => void;
    quantity: (id: string) => number;
    bar?: React.ReactNode;
    demo: boolean;
  };
};
function imageOf(p: Dish) {
  if (p.price === null) return dishImage(p);
  return (
    safeImage(p.image_url) ||
    demoImage(p.id) ||
    (p.station === "bar"
      ? "/assets/brew/view-2.webp"
      : "/assets/brew/porter.webp")
  );
}
function price(p: LiveDish) {
  return p.available ? money(p.price) : "Agotado";
}
export function Tasting({ items, openSheet, order }: TastingProps) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState(readSaved);
  const [onlySaved, setOnlySaved] = useState(false);
  const [selectedId, select] = useState<string>();
  const [option, choose] = useState(0);
  const [pairId, setPair] = useState<string>();
  const selected = items.find((p) => p.id === selectedId);
  const pair = items.find((p) => p.id === pairId);
  const [savedLocally, canSave] = useState(true);
  const touchX = useRef<number | null>(null);
  const category = params.get("categoria") || "Todo";
  const groups = [
    ...new Set(["Todo", "Cocina", "Barra", ...items.map((p) => p.category)]),
  ];
  const active = groups.includes(category)
    ? category
    : category === "Gin y coctelería"
      ? "Barra"
      : "Todo";
  const tourLink = "/recorrido?zona=Barra" + (order?.demo ? "&demo=1" : "");
  const result = items.filter(
    (p) =>
      (active === "Todo" ||
        p.category === active ||
        active === (p.station === "bar" ? "Barra" : "Cocina")) &&
      (!onlySaved || favorites.has(p.id)) &&
      normalized([p.name, p.description, p.category].join(" ")).includes(
        normalized(search),
      ),
  );
  const featured = result.find((p) => p.name === "Burger Porter") || result[0];
  const offset = result.indexOf(featured);
  const highlight = result.length
    ? result[(option + offset) % result.length]
    : null;
  function toggle(p: Dish) {
    const next = new Set(favorites);
    if (next.has(p.id)) next.delete(p.id);
    else next.add(p.id);
    setFavorites(next);
    try {
      localStorage.setItem(key, JSON.stringify([...next]));
      canSave(true);
    } catch {
      canSave(false);
    }
  }
  const count = items.filter((p) => favorites.has(p.id)).length;
  function changeGroup(g: string) {
    choose(0);
    setOnlySaved(false);
    setSearch("");
    setParams(
      (prev) => {
        if (g === "Todo") prev.delete("categoria");
        else prev.set("categoria", g);
        return prev;
      },
      { replace: true },
    );
  }
  function show(p: Dish | null) {
    select(p?.id);
    setPair(undefined);
  }
  const current = selected && (pair || selected);
  const suggestions = current
    ? items.filter(
        (p) =>
          p.station !== current.station && (p.price === null || p.available),
      )
    : [];
  const other = pair
    ? selected
    : current && suggestions.length
      ? suggestions[items.indexOf(current) % suggestions.length]
      : undefined;
  function advance(direction: number) {
    if (!result.length) return;
    if (selected)
      show(
        result[
          (Math.max(0, result.indexOf(selected)) + direction + result.length) %
            result.length
        ],
      );
    else choose((prev) => (prev + direction + result.length) % result.length);
  }
  useEffect(() => {
    if (!selected) return;
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") advance(1);
      if (e.key === "ArrowLeft") advance(-1);
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  function addButton(p: Dish) {
    if (!order || p.price === null) return null;
    const quantity = order.quantity(p.id);
    return (
      <button
        className="taste-add"
        disabled={!p.available || quantity >= 20}
        onClick={() => {
          order.add(p.id);
          show(null);
        }}
        aria-label={"Agregar " + p.name}
      >
        <span key={quantity}>{quantity || "+"}</span>
      </button>
    );
  }
  function saveButton(p: Dish) {
    const saved = favorites.has(p.id);
    return (
      <button
        className="taste-save"
        aria-pressed={saved}
        aria-label={(saved ? "Quitar de favoritos " : "Guardar ") + p.name}
        onClick={() => toggle(p)}
      >
        <Heart
          size={19}
          key={String(saved)}
          fill={saved ? "currentColor" : "none"}
        />
      </button>
    );
  }
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      touchX.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (touchX.current === null) return;
      const dx = e.changedTouches[0].clientX - touchX.current;
      if (Math.abs(dx) > 54) advance(dx > 0 ? -1 : 1);
      touchX.current = null;
    },
  };
  const controls = (
    <div className="taste-controls">
      <button aria-label="Producto anterior" onClick={() => advance(-1)}>
        <ChevronLeft size={20} />
      </button>
      <button aria-label="Producto siguiente" onClick={() => advance(1)}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
  return (
    <section className="tasting">
      <div className="taste-stage" {...swipe}>
        <div>
          <span className="brew-label">PORTER · BREW HOUSE</span>
          <h1>
            La carta<i>.</i>
          </h1>
          {order ? (
            <div className="taste-branch">{order.bar}</div>
          ) : (
            <p>
              De las{" "}
              <a href={MENU_SOURCE} target="_blank" rel="noreferrer">
                historias de Porter
              </a>
              . Imágenes ilustrativas.
              <br />
              Consultá precios y disponibilidad en el local.
            </p>
          )}
          <Link
            to={tourLink}
            target={order ? "_blank" : undefined}
            rel="noopener"
          >
            <Box size={17} /> Ir a la barra en 3D
          </Link>
        </div>
        {highlight && (
          <div className="taste-feature">
            <button
              key={highlight.id}
              onClick={() => show(highlight)}
              aria-label={"Descubrir " + highlight.name}
            >
              <img src={imageOf(highlight)} alt="" />
              <span>
                <small>{highlight.category}</small>
                {highlight.name} <ArrowUpRight size={20} />
              </span>
            </button>
            {result.length > 1 && controls}
          </div>
        )}
      </div>
      <div className="taste-bar">
        <label>
          <Search size={19} />
          <input
            type="search"
            aria-label="Buscar en la carta"
            placeholder="Buscá un plato, trago o ingrediente…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              choose(0);
            }}
          />
        </label>
        <button
          aria-pressed={onlySaved}
          onClick={() => {
            if (!onlySaved) changeGroup("Todo");
            setOnlySaved(!onlySaved);
            choose(0);
          }}
        >
          <Heart size={18} fill={onlySaved ? "currentColor" : "none"} />
          <span>Favoritos</span> {count}
        </button>
        <button
          disabled={!result.length}
          onClick={() =>
            show(result[Math.floor(Math.random() * result.length)])
          }
        >
          <Shuffle size={18} /> Sorprendeme
        </button>
      </div>
      <div className="taste-filters" aria-label="Categorías">
        {groups.map((g) => (
          <button
            key={g}
            aria-pressed={!onlySaved && active === g}
            onClick={(e) => {
              changeGroup(g);
              e.currentTarget.scrollIntoView({
                inline: "nearest",
                block: "nearest",
              });
            }}
          >
            {g === "Cocina" ? (
              <UtensilsCrossed size={15} />
            ) : g === "Barra" ? (
              <Martini size={15} />
            ) : null}
            {g}
          </button>
        ))}
      </div>
      <p className="taste-count" aria-live="polite">
        {onlySaved ? "Favoritos" : active} · {result.length}{" "}
        {result.length === 1 ? "opción" : "opciones"}{" "}
        {!savedLocally && " · Se guardan solo hasta recargar"}
      </p>
      <div className="taste-grid" key={active + onlySaved}>
        {result.map((p, n) => (
          <article
            key={p.id}
            style={{ animationDelay: Math.min(n, 7) * 45 + "ms" }}
          >
            <button
              className="taste-piece"
              onClick={() => show(p)}
              aria-label={"Ver " + p.name}
            >
              <img loading={n < 4 ? "eager" : "lazy"} src={imageOf(p)} alt="" />
              <span>
                <small>{p.category}</small>
                <strong>{p.name}</strong>
                {p.price === null ? (
                  <ArrowUpRight size={21} />
                ) : (
                  <b>{price(p)}</b>
                )}
              </span>
            </button>
            {saveButton(p)}
            {addButton(p)}
          </article>
        ))}
      </div>
      {!result.length && (
        <div className="taste-empty">
          <p>
            {onlySaved && !count
              ? "Tocá el corazón de lo que te tiente para guardarlo acá."
              : "No encontramos opciones para esa búsqueda."}
          </p>
          <button onClick={() => changeGroup("Todo")}>Ver toda la carta</button>
        </div>
      )}
      {current && (
        <Modal title={current.category} onClose={() => show(null)}>
          <div className="taste-detail" {...swipe}>
            <div className="taste-dish" key={current.id}>
              <img src={imageOf(current)} alt={current.name} />
              <div>
                <h3>{current.name}</h3>
                <p>{current.description}</p>
                {current.price === null ? (
                  <small>Imagen ilustrativa · Precio a confirmar</small>
                ) : (
                  <>
                    <small>{current.tags.join(" · ")}</small>
                    <strong>{price(current)}</strong>
                  </>
                )}
                {other && (
                  <button
                    className="taste-pair"
                    onClick={() => setPair(pair ? undefined : other.id)}
                  >
                    <img src={imageOf(other)} alt="" />
                    <span>
                      <small>{pair ? "Volver a" : "Probalo con"}</small>
                      {other.name}
                    </span>
                    <ArrowUpRight size={18} />
                  </button>
                )}
                {openSheet && current.image_url && (
                  <button
                    className="taste-source"
                    onClick={() => {
                      show(null);
                      openSheet(current.image_url!);
                    }}
                  >
                    <BookOpen size={15} /> Lámina original
                  </button>
                )}
              </div>
            </div>
            <div className="taste-actions">
              {saveButton(current)}
              <span>
                {favorites.has(current.id) ? "En favoritos" : "Guardar"}
              </span>
              {result.length > 1 && controls}
            </div>
            {order && current.price !== null && (
              <button
                className="taste-order"
                disabled={
                  !current.available || order.quantity(current.id) >= 20
                }
                onClick={() => {
                  order.add(current.id);
                  show(null);
                }}
              >
                Agregar al pedido · {price(current)}
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
