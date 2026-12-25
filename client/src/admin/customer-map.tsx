import { useMemo, useRef, useState, type PointerEvent } from "react";
import { useQuery } from "@tanstack/react-query";

export type CountryTotals = { country: string | null; profiles: number; analyses: number };

type Coordinate = [number, number];
type WorldCountry = { properties: { name: string } } & (
  { type: "Polygon"; arcs: number[][] } | { type: "MultiPolygon"; arcs: number[][][] }
);
type WorldTopology = {
  arcs: Coordinate[][];
  transform: { scale: Coordinate; translate: Coordinate };
  objects: { countries: { geometries: WorldCountry[] } };
};

const countryAliases = new Map([
  ["united states", "united states of america"], ["usa", "united states of america"],
  ["uk", "united kingdom"], ["uae", "united arab emirates"],
  ["الأردن", "jordan"], ["الاردن", "jordan"], ["السعودية", "saudi arabia"],
  ["مصر", "egypt"], ["الإمارات", "united arab emirates"], ["الامارات", "united arab emirates"],
]);

function countryKey(name: string) {
  const key = name.trim().toLowerCase();
  return countryAliases.get(key) ?? key;
}

async function loadShapes(signal: AbortSignal) {
  const response = await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error("Map unavailable");
  const world: WorldTopology = await response.json();
  const arcs = world.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      const lon = x * world.transform.scale[0] + world.transform.translate[0];
      const lat = y * world.transform.scale[1] + world.transform.translate[1];
      return [(lon + 180) * 2.5, (85 - lat) * 2.5].map((n) => n.toFixed(1)).join(",");
    });
  });

  return world.objects.countries.geometries.filter(({ properties }) => properties.name !== "Antarctica").map((country) => {
    const polygons = country.type === "Polygon" ? [country.arcs] : country.arcs;
    const path = polygons.flatMap((polygon) => polygon.map((ring) => {
      const points = ring.flatMap((index) => index >= 0 ? arcs[index] : [...arcs[~index]].reverse());
      return "M" + points.join("L") + "Z";
    })).join("");
    return { name: country.properties.name, path };
  });
}

const MAP_WIDTH = 900;
const MAP_HEIGHT = 360;
type MapView = { zoom: number; x: number; y: number };
const defaultView: MapView = { zoom: 1, x: 0, y: 0 };

function clampView({ zoom, x, y }: MapView): MapView {
  return { zoom, x: Math.max(0, Math.min(x, MAP_WIDTH - MAP_WIDTH / zoom)), y: Math.max(0, Math.min(y, MAP_HEIGHT - MAP_HEIGHT / zoom)) };
}

export function CustomerMap({ countries }: { countries: CountryTotals[] }) {
  const [view, setView] = useState(defaultView);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const { data: shapes, isError } = useQuery({ queryKey: ["world-atlas"], queryFn: ({ signal }) => loadShapes(signal), staleTime: Infinity });

  const totals = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of countries) {
      if (!entry.country) continue;
      const key = countryKey(entry.country);
      map.set(key, (map.get(key) ?? 0) + entry.analyses);
    }
    return map;
  }, [countries]);
  const maximum = Math.max(1, ...totals.values());

  function zoomBy(multiplier: number) {
    setView((previous) => {
      const zoom = Math.max(1, Math.min(8, previous.zoom * multiplier));
      return clampView({
        zoom,
        x: previous.x + (MAP_WIDTH / previous.zoom - MAP_WIDTH / zoom) / 2,
        y: previous.y + (MAP_HEIGHT / previous.zoom - MAP_HEIGHT / zoom) / 2,
      });
    });
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (view.zoom === 1 || event.button !== 0 || !event.isPrimary) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const current = drag.current;
    const element = event.currentTarget;
    if (!current || current.id !== event.pointerId || !event.buttons || !element.clientWidth) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      element.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    current.moved = true;
    current.x = event.clientX;
    current.y = event.clientY;
    const width = element.clientWidth;
    setView((previous) => {
      const scale = MAP_WIDTH / (previous.zoom * width);
      return clampView({ ...previous, x: previous.x - dx * scale, y: previous.y - dy * scale });
    });
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  const selectedCount = selected === null ? undefined : totals.get(countryKey(selected));
  return (
    <>
      <div className="customer-map-wrap">
        <div className="customer-map-controls" role="group" aria-label="Map zoom">
          <button type="button" aria-label="Zoom in" title="Zoom in" disabled={!shapes || view.zoom === 8} onClick={() => zoomBy(2)}>+</button>
          <button type="button" aria-label="Zoom out" title="Zoom out" disabled={view.zoom === 1} onClick={() => zoomBy(0.5)}>−</button>
          <button type="button" disabled={view.zoom === 1} onClick={() => setView(defaultView)}>Reset</button>
        </div>
        <svg id="customer-world-map" viewBox={`${view.x} ${view.y} ${MAP_WIDTH / view.zoom} ${MAP_HEIGHT / view.zoom}`}
          role="group" aria-label="World map of skin analyses" data-zoomed={view.zoom > 1 ? "" : undefined} data-dragging={dragging ? "" : undefined}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
          {shapes?.map(({ name, path }) => {
            const count = totals.get(countryKey(name));
            const label = `${name} · ${count === undefined ? "No reported data" : `${count} analyses`}`;
            return <path key={name} d={path} fill={count ? `hsl(316 34% ${76 - 39 * count / maximum}%)` : "#e5dce7"}
              tabIndex={count === undefined ? undefined : 0} aria-label={count === undefined ? undefined : label}
              onFocus={count === undefined ? undefined : () => setSelected(name)} onClick={count === undefined ? undefined : () => setSelected(name)}>
              <title>{label}</title>
            </path>;
          })}
        </svg>
      </div>
      <p id="customer-map-note" role="status">{isError ? "Map unavailable. Country totals are listed below."
        : !shapes ? "Loading country boundaries."
        : selectedCount !== undefined ? `${selected} · ${selectedCount} analyses`
        : "Darker purple means more analyses. Select a highlighted country for its count."}</p>
      <small>Boundaries: Natural Earth / World Atlas</small>
    </>
  );
}
