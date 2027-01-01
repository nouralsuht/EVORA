import { useEffect, useId, useState } from "react";
import { useI18n } from "@/utils/i18n";
import { PhotoInput } from "./photo-input";
import { MakeupMatch } from "./color-makeup";
import { Button } from "./ui/button";
import { loadImage, sourceToJpeg } from "@/utils/image";
import { fabricShape, readPortrait } from "@/utils/color-analysis";
import { Bookmark, Download, RotateCcw } from "lucide-react";
import { useUser } from "@/customer";
import { customFetch } from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import "./color-studio.css";

const errors = {
  eyes: [
    "Look straight ahead with both eyes open and unobstructed.",
    "انظري للأمام مع فتح العينين وإزالة النظارات الداكنة.",
  ],
  cast: [
    "Color is missing or the light is tinted. Retake in indirect daylight without filters.",
    "الألوان غير واضحة أو الإضاءة ملوّنة. أعيدي التصوير بضوء نهار غير مباشر وبدون فلتر.",
  ],
  mixed: [
    "Different light colors fall on your face. Turn off indoor lights and face a window.",
    "ألوان الإضاءة مختلفة على جانبي وجهك. أطفئي إضاءة الغرفة وواجهي النافذة.",
  ],
  blur: [
    "Eye details are unclear. Refocus and try again.",
    "تفاصيل العينين غير واضحة. تأكدي من وضوح الصورة وأعيدي المحاولة.",
  ],
  model: [
    "The face model could not load. Check your connection and retry.",
    "تعذّر تحميل أداة تحديد الوجه. تحققي من الاتصال وحاولي مجددًا.",
  ],
  none: ["No face detected. Try a clear front-facing photo.", "لم نرصد وجهًا. جرّبي صورة أمامية واضحة."],
  multiple: ["Use a photo with only one face.", "اختاري صورة فيها وجه واحد فقط."],
  frame: ["Include your forehead, chin and shoulders.", "أظهري الجبهة والذقن والكتفين بالكامل."],
  pose: ["Face the camera directly and keep your head level.", "انظري مباشرة للكاميرا دون إمالة الرأس."],
  small: [
    "Move closer or upload a higher resolution portrait.",
    "اقتربي من الكاميرا أو ارفعي صورة بدقة أعلى.",
  ],
  shadow: [
    "Uneven light across your face. Face a window without direct sun.",
    "الإضاءة غير متساوية على الوجه. واجهي نافذة بعيدًا عن الشمس المباشرة.",
  ],
  exposure: [
    "Some areas lose detail. Try softer, even daylight.",
    "بعض المناطق شديدة السطوع أو العتمة. جرّبي ضوء نهار موزّعًا.",
  ],
  failed: ["Could not read this image. Try another photo.", "تعذّرت قراءة الصورة. جرّبي صورة أخرى."],
};
const rounds = [
  [
    ["Temperature", "دفء اللون"],
    ["Warm", "دافئ", "#e99a73"],
    ["Cool", "بارد", "#dc8db4"],
  ],
  [
    ["Depth", "عمق اللون"],
    ["Light", "فاتح", "#bccddd"],
    ["Deep", "داكن", "#284563"],
  ],
  [
    ["Intensity", "التشبّع"],
    ["Bright", "زاهٍ", "#009a88"],
    ["Muted", "هادئ", "#75978f"],
  ],
  [
    ["Metal", "المعدن"],
    ["Gold", "ذهبي", "#d5aa55"],
    ["Silver", "فضي", "#c5cbd2"],
  ],
];
function downloadPalette(colors, report) {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 180 + Math.ceil(colors.length / 5) * 190 + (report ? 220 : 0);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#191816";
  ctx.fillRect(0, 0, 1000, canvas.height);
  ctx.fillStyle = "#ebcf92";
  ctx.font = "52px Georgia";
  ctx.textAlign = "left";
  ctx.fillText("EVORA   /   " + (report?.title || (document.documentElement.lang === "ar" ? "لوحة ألواني" : "Personal palette")), 54, 90);
  if (report) {
    ctx.font = "30px sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText(report.summary, 54, 160, 890);
    ctx.fillStyle = report.hex;
    ctx.fillRect(54, 196, 48, 48);
    ctx.fillStyle = "#ebcf92";
    ctx.font = "25px monospace";
    ctx.fillText(report.metrics, 124, 230, 820);
    ctx.font = "22px sans-serif";
    ctx.fillText(report.note, 54, 302, 890);
    ctx.translate(0, 220);
  }
  colors.forEach((color, i) => {
    const x = 54 + (i % 5) * 180,
      y = 150 + Math.floor(i / 5) * 190;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 168, 136);
    const code = ctx.fillStyle;
    ctx.fillStyle = "#fff";
    ctx.font = "22px monospace";
    ctx.fillText(code, x, y + 166);
  });
  const link = document.createElement("a");
  link.download = report ? "EVORA-analysis-" + report.hex.slice(1) + ".png" : "EVORA-palette.png";
  link.href = canvas.toDataURL();
  link.click();
}
const seasons = {
  spring: ["Spring", "الربيع"],
  summer: ["Summer", "الصيف"],
  autumn: ["Autumn", "الخريف"],
  winter: ["Winter", "الشتاء"],
};
const tones = [
  ["Warm", "دافئ"],
  ["Cool", "بارد"],
  ["Neutral", "محايد"],
];
function reportFor(item, tr) {
  const {
    style: { tone, season, choices },
    light,
    chroma,
    a,
    b,
    hex,
  } = item;
  return {
    title: tr(...seasons[season]),
    summary: [
      tr("Undertone", "اللون التحتي للبشرة") + " · " + tr(...tones[tone]),
      tr(...rounds[2][choices[2] + 1].slice(0, 2)),
      tone === 2 ? tr("Gold and silver", "الذهب والفضة") : tr(...rounds[3][tone + 1].slice(0, 2)),
    ].join("   /   "),
    hex,
    metrics:
      hex.toUpperCase() +
      " · L* " +
      light.toFixed(1) +
      " · C* " +
      chroma.toFixed(1) +
      " · a* " +
      a.toFixed(1) +
      " · b* " +
      b.toFixed(1),
    note: tr("Photo-based estimate. Lighting can affect the result.", "قد تختلف النتيجة باختلاف الإضاءة."),
  };
}
function Fabric({ src, shape: { width, height, path }, color }) {
  const id = useId();
  const { tr } = useI18n();
  return (
    <svg
      className="cloth-photo"
      viewBox={"0 0 " + width + " " + height}
      role="img"
      aria-label={tr("Fabric preview", "معاينة القماش")}
    >
      <image href={src} width={width} height={height} />
      <defs>
        <linearGradient id={"fold-" + id} x2="1" y2=".25">
          {[0, 0.26, -0.22, 0.12, -0.25, 0.33, -0.17, 0.25, -0.28, 0.14, 0].map((v, i) => (
            <stop key={i} offset={i / 10} stopColor={v < 0 ? "black" : "white"} stopOpacity={Math.abs(v)} />
          ))}
        </linearGradient>
      </defs>
      <path d={path} fill={color} style={{ transition: "fill .55s ease" }} />
      <path d={path} fill={"url(#fold-" + id + ")"} />
    </svg>
  );
}
function Draping({ src, reading, reset, save, saved, account, busy }) {
  const { tr } = useI18n();
  const [round, setRound] = useState(rounds.length);
  const { tone, season, choices, palette } = reading.style;
  const [split, setSplit] = useState(50);
  const [side, setSide] = useState(false);
  const [preview, setPreview] = useState(null);
  const done = round === rounds.length;
  const [title, left, right] = rounds[done ? 0 : round];
  const { hex, light, chroma, a, b } = reading;
  const go = (i) => {
    setRound(i);
    setPreview(null);
    setSplit(50);
  };
  const portrait = (color, id) => <Fabric key={id} color={color} src={src} shape={reading} />;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <div dir="ltr" className={"cloth-stage " + (!done && side ? "cloth-pair" : "")}>
          {portrait(done ? preview || palette[0] : left[2], "first")}
          {!done && (
            <div
              className={side ? "" : "absolute inset-0"}
              style={{ clipPath: side ? "none" : "inset(0 0 0 " + split + "%)" }}
            >
              {portrait(right[2], "second")}
            </div>
          )}
          {!done && !side && (
            <>
              <div className="cloth-line" style={{ left: split + "%" }}>
                <span>↔</span>
              </div>
              <input
                aria-label={tr("Compare fabrics", "مقارنة الأقمشة")}
                type="range"
                min="0"
                max="100"
                value={split}
                onChange={(e) => setSplit(+e.target.value)}
              />
            </>
          )}
        </div>
        <div className="flex flex-wrap justify-between gap-2 mt-3">
          {!done && (
            <Button variant="outline" onClick={() => setSide(!side)}>
              {side ? tr("Slider", "المقارنة بالسحب") : tr("Side by side", "جنبًا إلى جنب")}
            </Button>
          )}
          <Button variant="ghost" onClick={reset}>
            <RotateCcw size={15} />
            {tr("Change photo", "تغيير الصورة")}
          </Button>
        </div>
      </div>
      <div aria-live="polite" className="self-center">
        <p className="text-sm font-medium text-primary">
          {done ? (
            tr("Estimated color season", "موسم الألوان الأقرب إليكِ")
          ) : (
            <>
              {tr("Fabric comparison", "مقارنة الأقمشة")} · <bdi dir="ltr">0{round + 1} / 04</bdi>
            </>
          )}
        </p>
        <h2 className="font-display text-4xl md:text-5xl my-4">
          {done ? tr(...seasons[season]) : tr(...title)}
        </h2>
        {done ? (
          <>
            <p className="font-medium mb-2">
              {tr("Undertone", "اللون التحتي للبشرة")} · {tr(...tones[tone])}
            </p>
            <p>
              {choices[2] === 0
                ? tr("Try vivid colors", "جرّبي الألوان الزاهية")
                : tr("Try muted colors", "جرّبي الألوان الهادئة")}{" "}
              · {tone === 2 ? tr("Gold and silver", "الذهب والفضة") : tr(...rounds[3][tone + 1].slice(0, 2))}
            </p>
            <p className="text-sm mt-2">
              {tr(
                "An estimate from the photo, sensitive to lighting. Tap a shade to preview.",
                "قد تختلف النتيجة باختلاف الإضاءة. اضغطي على أي لون لتجربته.",
              )}
            </p>
            <MakeupMatch reading={reading} image={src} />
            <p className="mt-5 font-medium">{tr("Trending now · 10 shades", "ألوان رائجة · ١٠ درجات")}</p>
            <div className="grid grid-cols-5 md:grid-cols-10 gap-2 my-3">
              {palette.map((color, i) => (
                <div key={color} className="contents">
                  {i === 10 && (
                    <p className="col-span-full mt-2">{tr("Everyday neutrals", "ألوان محايدة لكل يوم")}</p>
                  )}
                  {i === 20 && (
                    <p className="col-span-full mt-2">
                      {tr("Your seasonal shades & metals", "ألوان موسمك ودرجات المعادن")}
                    </p>
                  )}
                  <button
                    title={color}
                    aria-label={tr("Shade ", "درجة ") + (i + 1)}
                    aria-pressed={(preview || palette[0]) === color}
                    className="aspect-square rounded-xl border aria-pressed:ring-2 ring-primary ring-offset-2"
                    style={{ background: color }}
                    onClick={() => setPreview(color)}
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={saved || busy}>
                <Bookmark size={16} />
                {saved ? tr("Analysis saved", "تم حفظ التحليل") : tr("Save analysis", "حفظ التحليل")}
              </Button>
              <Button variant="outline" onClick={() => downloadPalette(palette, reportFor(reading, tr))}>
                <Download size={16} />
                {tr("Download report", "تنزيل التقرير")}
              </Button>
              <Button variant="outline" onClick={() => downloadPalette(palette)}>
                <Download size={16} />
                {tr("Download palette", "تنزيل اللوحة")}
              </Button>
              <Button variant="ghost" onClick={() => go(0)}>
                {tr("Compare fabrics", "مقارنة الأقمشة")}
              </Button>
            </div>
            <p role="status" className="mt-3 text-sm">
              {account
                ? saved
                  ? tr("Analysis and photo saved to your account.", "حُفظ التحليل والصورة في حسابك.")
                  : tr(
                      "Saving adds this photo and analysis to your account on all devices.",
                      "عند الحفظ، تُضاف الصورة والتحليل إلى حسابك للرجوع إليهما من أي جهاز.",
                    )
                : saved
                  ? tr("Analysis and photo saved in this browser.", "تم حفظ التحليل والصورة على هذا المتصفح.")
                  : tr(
                      "As a guest, saving keeps your photo and analysis in this browser only.",
                      "كزائرة، يتم حفظ الصورة والتحليل في هذا المتصفح فقط.",
                    )}
            </p>
          </>
        ) : (
          <>
            <p>
              {tr("Suggested match", "اقتراحنا")} ·{" "}
              {choices[round] === 2 ? tr("Both", "كلاهما") : tr(...[left, right][choices[round]].slice(0, 2))}
            </p>
            <div dir="ltr" className="grid grid-cols-2 gap-3 mt-6">
              {[left, right].map(([en, ar, color], i) => (
                <div
                  key={en}
                  className={
                    "rounded-2xl border p-3 text-center " +
                    (choices[round] === i || choices[round] === 2 ? "border-primary" : "")
                  }
                >
                  <span className="block rounded-xl h-14 mb-3" style={{ backgroundColor: color }} />
                  {tr(en, ar)}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-between mt-3">
              <Button variant="ghost" onClick={() => go(rounds.length)}>
                {tr("Your palette", "لوحة ألوانك")}
              </Button>
              <Button variant="ghost" disabled={!round} onClick={() => go(round - 1)}>
                {tr("Back", "السابق")}
              </Button>
              <Button variant="outline" onClick={() => go(round + 1)}>
                {round === 3 ? tr("Finish", "إنهاء") : tr("Next", "التالي")}
              </Button>
            </div>
          </>
        )}
        <div className="border-t mt-7 pt-5 flex gap-4 items-center">
          <span className="size-12 rounded-full border shrink-0" style={{ backgroundColor: hex }} />
          <div>
            <p>{tr("Skin color in this photo", "لون البشرة في هذه الصورة")}</p>
            <p dir="ltr" className="text-sm tabular-nums">
              {hex.toUpperCase()} · L* {light.toFixed(1)} · C* {chroma.toFixed(1)}
            </p>
          </div>
        </div>
        <details className="text-sm mt-3 leading-relaxed">
          <summary className="cursor-pointer">{tr("How we measured it", "كيف قسنا اللون؟")}</summary>
          <p>
            {tr(
              "We estimate warmth from the balance of yellow and red in five skin samples. Chroma and brow-to-skin contrast guide the season. These styling rules are approximate.",
              "نقدّر دفء لون بشرتك من توازن الأصفر والأحمر في خمس مناطق من الوجه. ونقترح موسم الألوان حسب تشبّع اللون ومدى التباين بين البشرة والحاجبين. النتيجة تقريبية.",
            )}
          </p>
          <div dir="ltr" className="flex gap-1 items-center">
            {reading.regions.map((rgb, i) => (
              <span
                key={i}
                className="size-6 rounded-full"
                style={{ background: "rgb(" + rgb.join(",") + ")" }}
              />
            ))}{" "}
            a* {a.toFixed(1)} · b* {b.toFixed(1)}
          </div>
        </details>
      </div>
    </div>
  );
}

export async function measureColors(src) {
  const [img, { detectImage }] = await Promise.all([loadImage(src), import("@/utils/face")]);
  const face = await detectImage(img);
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return readPortrait(ctx.getImageData(0, 0, c.width, c.height), face);
}
export function colorRecord(reading) {
  const { style, regions, light, chroma, a, b, hex, contrast } = reading;
  return {
    date: Date.now(),
    style,
    regions,
    light,
    chroma,
    a,
    b,
    hex,
    contrast,
    shape: { width: reading.width, height: reading.height, path: reading.path },
  };
}
export function colorError(error, tr) {
  return tr(...(errors[error.code] || errors[error.message] || errors.failed));
}
export function CompleteColors({ item, image }) {
  const { tr } = useI18n();
  const report = reportFor(item, tr);
  return (
    <section className="mt-7 border-t pt-6 complete-colors">
      <h2 className="eyebrow">{tr("Color analysis & makeup", "تحليل الألوان والمكياج")}</h2>
      <SavedPreview item={item} image={image} photo={{}} storageKey="complete">
        <p className="text-xs w-full">{report.note}</p>
        <Button variant="outline" onClick={() => downloadPalette(item.style.palette, report)}>
          <Download size={16} />
          {tr("Download color palette", "تنزيل لوحة الألوان")}
        </Button>
      </SavedPreview>
    </section>
  );
}
export function ColorStudio() {
  const { user, isSignedIn } = useUser();
  const storageKey = "evora.color.v1." + (isSignedIn ? user?.id : "guest");
  return <ColorSession key={storageKey} storageKey={storageKey} account={isSignedIn} />;
}
const endpoint = "/api/beauty/color-analyses";
async function accountPortrait(src) {
  if (src.startsWith("data:image/jpeg;base64,") && src.length < 660000) return src;
  const img = await loadImage(src);
  for (const max of [1120, 960, 720, 512]) {
    const jpeg = sourceToJpeg(img, img.naturalWidth, img.naturalHeight, max, 0.82);
    if (jpeg.length < 660000) return jpeg;
  }
  throw Error("portrait-size");
}
function SavedPortrait({ item, storageKey, children }) {
  const { tr } = useI18n();
  const photo = useQuery({
    queryKey: ["color-photo", storageKey, item.id],
    enabled: Boolean(item.id && item.hasPhoto),
    gcTime: 0,
    retry: 1,
    queryFn: ({ signal }) =>
      customFetch(endpoint + "/" + item.id + "/photo", { signal, responseType: "json" }),
  });
  const image = item.id ? photo.data?.image : item.image;
  return <SavedPreview {...{ image, item, photo, storageKey }}>{children}</SavedPreview>;
}
function SavedPreview({ image, item, photo, storageKey, children }) {
  const { tr } = useI18n();
  const [selected, setSelected] = useState(null);
  // Older photos need just the jaw outline. Never run color analysis again.
  const legacy = useQuery({
    queryKey: ["color-outline", storageKey, item.id ?? item.date],
    enabled: Boolean(image && !item.shape),
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [img, { detectImage }] = await Promise.all([loadImage(image), import("@/utils/face")]);
      return fabricShape(await detectImage(img), img.naturalWidth, img.naturalHeight);
    },
  });
  const shape = item.shape || legacy.data;
  const canTry = Boolean(image && shape);
  const report = reportFor(item, tr);
  return (
    <div className={"saved-color mt-5 " + (image ? "with-portrait" : "")}>
      {image && (
        <div className="saved-face">
          <div className="cloth-stage">
            {selected && shape ? (
              <Fabric src={image} shape={shape} color={selected} />
            ) : (
              <img
                className="cloth-photo object-contain"
                alt={tr("Saved portrait", "الصورة المحفوظة")}
                src={image}
              />
            )}
            {selected && (
              <button
                type="button"
                className="absolute bottom-3 start-3 rounded-full bg-background px-4 py-2 text-sm text-foreground shadow"
                onClick={() => setSelected(null)}
              >
                {tr("Original", "الأصلية")}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="min-w-0">
        <h3 className="font-display text-3xl mb-2">{report.title}</h3>
        <p>{report.summary}</p>
        <MakeupMatch reading={item} image={image} />
        {photo.isLoading || legacy.isLoading ? (
          <p role="status">{tr("Preparing preview…", "جارٍ تجهيز المعاينة…")}</p>
        ) : photo.isError || legacy.isError ? (
          <Button variant="outline" onClick={() => (photo.isError ? photo.refetch() : legacy.refetch())}>
            {tr("Retry preview", "إعادة تحميل المعاينة")}
          </Button>
        ) : (
          <p className="text-sm mt-2">
            {canTry
              ? tr("Tap a shade to try it on your photo.", "اضغطي على أي لون لتجربته على صورتك.")
              : tr("This earlier analysis has no saved photo.", "هذا التحليل السابق محفوظ بدون صورة.")}
          </p>
        )}
        <div className="saved-swatches my-4">
          {item.style.palette.map((color, i) => (
            <button
              type="button"
              key={color}
              disabled={!canTry}
              aria-label={tr("Try shade ", "تجربة اللون ") + (i + 1)}
              title={color}
              aria-pressed={selected === color}
              onClick={() => setSelected(color)}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <p dir="ltr" className="text-xs mb-2">
          {report.metrics}
        </p>
        <div className="flex flex-wrap gap-2 items-center">{children}</div>
      </div>
    </div>
  );
}
function HistoryEntry({ item, storageKey, summary, children }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="border-b py-4" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer">{summary}</summary>
      {open && (
        <>
          <SavedPortrait item={item} storageKey={storageKey}>
            {children}
          </SavedPortrait>
        </>
      )}
    </details>
  );
}
function ColorSession({ storageKey, account }) {
  const client = useQueryClient();
  const queryKey = ["color-history", storageKey];
  const remote = useQuery({
    queryKey,
    enabled: account,
    retry: 1,
    gcTime: 0,
    queryFn: ({ signal }) => customFetch(endpoint, { signal, responseType: "json" }),
  });
  const [local, setLocal] = useState(() => {
    try {
      const items = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return items.filter(
        (item) =>
          [20, 40].includes(item?.style?.palette?.length) &&
          item.style.season in seasons &&
          tones[item.style.tone] &&
          Array.isArray(item.style.choices) &&
          typeof item.hex === "string" &&
          [item.light, item.chroma, item.a, item.b, item.date].every(Number.isFinite),
      );
    } catch {
      return [];
    }
  });
  const [storageError, setStorageError] = useState(false);
  const [busy, setBusy] = useState(false);
  const history = [...(remote.data || []), ...local];
  function persist(items) {
    localStorage.setItem(storageKey, JSON.stringify(items));
    setLocal(items);
  }
  async function update(item, remove = false) {
    if (busy) return;
    setBusy(true);
    setStorageError(false);
    try {
      if (!account || (remove && !item.id)) {
        persist(remove ? local.filter((other) => other !== item) : [item, ...local]);
        return;
      }
      const payload = !remove && item.image ? { ...item, image: await accountPortrait(item.image) } : item;
      const result = remove
        ? await customFetch(endpoint + "/" + item.id, { method: "DELETE" })
        : await customFetch(endpoint, {
            method: "POST",
            body: JSON.stringify(payload),
            responseType: "json",
          });
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, (old = []) =>
        remove
          ? old.filter((other) => other.id !== item.id)
          : [result, ...old.filter((other) => other.id !== result.id)],
      );
      if (!remove && local.includes(item)) persist(local.filter((other) => other !== item));
      client.invalidateQueries({ queryKey });
    } catch {
      setStorageError(true);
    } finally {
      setBusy(false);
    }
  }
  const { tr, lang } = useI18n();
  const [src, setSrc] = useState(null);
  const [reading, setReading] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    async function measure() {
      const started = performance.now();
      const result = await measureColors(src);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        await new Promise((resolve) => setTimeout(resolve, Math.max(0, 1550 - performance.now() + started)));
      if (!cancelled) setReading(result);
    }
    measure().catch((e) => {
      if (!cancelled) setError(errors[e.code] || errors[e.message] || errors.failed);
    });
    return () => {
      cancelled = true;
    };
  }, [src, attempt]);
  const change = (value) => {
    setReading(null);
    setError(null);
    setSrc(value);
  };
  return (
    <section className="rounded-[1.8rem] border border-primary/25 bg-card p-5 md:p-9">
      {reading ? (
        <Draping
          src={src}
          reading={reading}
          reset={() => change(null)}
          account={account}
          busy={busy || remote.isLoading}
          saved={(account ? remote.data || [] : local).some(
            (item) =>
              (account ? item.hasPhoto : item.image === src) &&
              item.hex === reading.hex &&
              item.style.season === reading.style.season &&
              JSON.stringify(item.style.palette) === JSON.stringify(reading.style.palette) &&
              JSON.stringify(item.regions) === JSON.stringify(reading.regions),
          )}
          save={() => {
            update({ ...colorRecord(reading), image: src });
          }}
        />
      ) : (
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <div className="flex mb-6" dir="ltr">
              {["#e6b58f", "#c88772", "#883c35", "#707961", "#283e43", "#c8a05e"].map((c) => (
                <span
                  key={c}
                  style={{ background: c }}
                  className="size-12 border-2 border-card rounded-full -me-2"
                />
              ))}
            </div>
            <h2 className="font-display text-4xl mb-4">{tr("Discover your season", "اكتشفي موسم ألوانك")}</h2>
            <p>
              {tr(
                "Face a window in soft daylight. Include your shoulders and skip makeup and filters.",
                "واجهي النافذة في ضوء نهار غير مباشر. احرصي على ظهور وجهك وكتفيك، من دون مكياج أو فلاتر.",
              )}
            </p>
            <p className="mt-4 text-sm">
              {tr(
                "Analysis runs on your device for free. Only saving to your account uploads the photo.",
                "التحليل مجاني على جهازك. تُرفع الصورة فقط عند حفظ التحليل بحسابك.",
              )}
            </p>
          </div>
          <div>
            <PhotoInput
              required
              label={tr("Portrait", "صورة الوجه")}
              value={src}
              onChange={change}
              testId="color-portrait"
              scan={!error}
            />
            {src && !error && (
              <p role="status" className="mt-3 animate-pulse motion-reduce:animate-none">
                {tr("Checking light and sampling five areas…", "نفحص الإضاءة ونقيس اللون في خمس مناطق…")}
              </p>
            )}
            {error && (
              <div role="alert" className="mt-3">
                {tr(...error)}{" "}
                <Button
                  variant="outline"
                  onClick={() => {
                    if (error !== errors.model) return change(null);
                    setError(null);
                    retry(attempt + 1);
                  }}
                >
                  {error === errors.model
                    ? tr("Retry", "إعادة المحاولة")
                    : tr("Retake photo", "إعادة التصوير")}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
      {remote.isLoading && (
        <p role="status">{tr("Loading saved analyses…", "جارٍ تحميل التحليلات المحفوظة…")}</p>
      )}
      {remote.isError && (
        <p role="alert">
          {tr("Can't load account history.", "تعذّر تحميل سجل الحساب.")}{" "}
          <Button variant="outline" onClick={() => remote.refetch()}>
            {tr("Retry", "إعادة المحاولة")}
          </Button>
        </p>
      )}
      {storageError && (
        <p role="alert">
          {account
            ? tr(
                "Could not sync this change. Check your connection and sign-in, then retry.",
                "تعذّرت المزامنة. تأكدي من الاتصال وتسجيل الدخول وأعيدي المحاولة.",
              )
            : tr(
                "Browser storage unavailable. Download the report instead.",
                "تعذّر الحفظ في المتصفح. يمكنك تنزيل التقرير.",
              )}
        </p>
      )}
      {history.length > 0 && (
        <div className="mt-8 border-t pt-6">
          <h2 className="font-display text-3xl mb-3">{tr("Saved analyses", "التحليلات المحفوظة")}</h2>
          {history.map((item) => {
            const report = reportFor(item, tr);
            return (
              <HistoryEntry
                item={item}
                storageKey={storageKey}
                key={item.id ? "cloud-" + item.id : "local-" + item.date}
                summary={
                  <>
                    <span
                      className="inline-block align-middle size-6 rounded-full mx-2"
                      style={{ backgroundColor: item.hex }}
                    />
                    {report.title} · {tr(...tones[item.style.tone])} · {new Date(item.date).toLocaleString(lang === "ar" ? "ar-EG" : "en")}
                    {account && !item.id && tr(" · This browser only", " · على هذا المتصفح فقط")}
                  </>
                }
              >
                <p className="text-xs w-full">{report.note}</p>
                {account && !item.id && (
                  <Button disabled={busy} onClick={() => update(item)}>
                    {tr("Move to account", "نقل إلى حسابي")}
                  </Button>
                )}
                <Button onClick={() => downloadPalette(item.style.palette, report)}>
                  {tr("Download report", "تنزيل التقرير")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(tr("Delete this saved analysis?", "حذف هذا التحليل المحفوظ؟")))
                      update(item, true);
                  }}
                >
                  {tr("Delete", "حذف")}
                </Button>
              </HistoryEntry>
            );
          })}
        </div>
      )}
    </section>
  );
}
