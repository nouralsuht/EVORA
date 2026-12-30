import { mappedAreas } from "@/utils/skin-regions";
import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/utils/i18n";

// Sparse MediaPipe contours and cross-links keep the skin visible.
const paths = [
  [10,109,67,103,54,21,162,127,234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454,356,389,251,284,332,297,338,10],
  [54,104,69,108,151,337,299,333,284],
  [162,71,63,105,66,107,9,336,296,334,293,301,389],
  [10,151,9,168,6,197,195,5,4,1,2,0],
  [103,104,71,127,33,63,69,67,108,66,151,107,168,336,151,296,337,297,299,293,263,356,301,333,332],
  [109,108,105,69,54],[338,337,334,299,284],
  [234,33,145,133,168,362,374,263,454],
  [127,116,101,50,205,61,172],[356,345,330,280,425,291,397],
  [234,116,145,101,133,122,6,351,362,330,374,345,454],
  [93,116,50,132,205,58,61,136,91,148,17,377,321,365,291,288,425,361,280,345,323],
  [50,129,122,195,351,358,280],[101,129,98,205],[330,358,327,425],
  [133,129,4,358,362],[61,98,1,327,291],[98,2,327],[61,0,291,321,17,91,61],[17,152],
];
const nodes = [...new Set(paths.flat())];

function Mesh({ points }) {
  const d = useMemo(() => paths.map(path => path.map((id, i) => {
    const p = points[id];
    return (i ? "L" : "M") + (1000*p.x).toFixed(1) + " " + (1000*p.y).toFixed(1);
  }).join("")).join(""), [points]);
  return <g fill="#aeffff">
    <path d={d} fill="none" stroke="#c2ffff" strokeOpacity=".58" strokeWidth=".9" vectorEffect="non-scaling-stroke" />
    {nodes.map(id => <circle key={id} cx={points[id].x*1000} cy={points[id].y*1000} r="4.3" />)}
  </g>;
}

export function SkinMap({ image, mapped, selected, colors }) {
  const { tr } = useI18n();
  const img = useRef(null);
  const [mesh,setMesh] = useState(null);
  const [grid,setGrid] = useState(false);
  useEffect(() => {
    let active = true;
    const el = img.current;
    setMesh(null);
    Promise.all([import("@/utils/face"), el.decode()])
      .then(([face]) => active && face.detectImage(el))
      .then(points => { if (active) setMesh(points); })
      .catch(() => { if (active) setMesh(false); });
    return () => { active = false; };
  }, [image]);
  const current = mapped.find(m => m.index === selected);
  const areas = mappedAreas(current, mesh);
  return <>
    <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl bg-black" dir="ltr">
      <img ref={img} src={image} alt={tr("Your skin analysis photo", "صورة تحليل بشرتك")} className="block h-auto max-h-[54dvh] w-auto max-w-full" />
      {current && (
        <svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          {grid && mesh && <Mesh points={mesh} />}
          <g color={colors[selected % colors.length]} stroke="white" strokeWidth="1.6" fill="currentColor" fillOpacity=".2" style={{filter:"drop-shadow(0 1px 2px #31162d99)"}}>
            {areas.map((area,i) => area.points
              ? <polygon key={i} points={area.points} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              : <ellipse key={i} {...area} vectorEffect="non-scaling-stroke" />)}
          </g>
        </svg>
      )}
    </div>
    {current && <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
      <strong>{current.label}</strong>
      {mesh && <button type="button" className="rounded-full border px-3 py-1.5 text-xs" aria-pressed={grid} onClick={() => setGrid(!grid)}>
        {grid ? tr("Hide mesh","إخفاء الشبكة") : tr("Show mesh","إظهار الشبكة")}
      </button>}
      {!areas.length && <p className="w-full text-center text-xs text-muted-foreground">{mesh === null ? tr("Locating…","جارٍ التحديد…") : tr("Location unclear in this photo.", "الموقع غير واضح في هذه الصورة.")}</p>}
    </div>}
  </>;
}
