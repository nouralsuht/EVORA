import { RequiredMark } from "../components/field-label";
import { LoadingProgress } from "@/components/loading-progress";
import { ExperienceReview } from "@/components/experience-review";
import { useContext, useEffect, useRef, useState } from "react";
import { StudioShades, StudioTransfer } from "@/components/color-makeup";
import { recommendedLook } from "@/utils/color-makeup";
import { useUser } from "@/customer";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  ImageUp,
  Download,
  SplitSquareHorizontal,
  X,
  Save,
  Pencil,
  Eraser,
  Trash2,
  Lock,
  Aperture,
  RotateCcw,
} from "lucide-react";
import {
  customFetch,
  useListMakeupLooks,
  getListMakeupLooksQueryKey,
  useSaveMakeupLook,
  useDeleteMakeupLook,
} from "@workspace/api-client-react";
import { Container } from "@/components/shell";
import { PageHeader, SignInPrompt, Skel } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ControlGroup, ShadeRow, StylePicker, EXTRA_SHADES } from "@/components/studio-controls";
import {
  EFFECT_INTENSITY,
  EXTRA_DEFAULTS,
  lookPreviewKey,
  normalizeLook,
  presetIntensities,
  roundedStrengths,
} from "@/utils/look-settings";
import { useStudioPreview } from "@/hooks/use-studio-preview";
import { useToast } from "@/hooks/use-toast";
import { useI18n } from "@/utils/i18n";
import { apiErrorMessage, invalidateBeauty } from "@/utils/api-helpers";
import { ACCEPTED, downloadDataUrl, sourceToJpeg } from "@/utils/image";
import { drawScene } from "@/utils/face";
import { cn } from "@/utils/utils";
const PRESETS = {
  natural: ["#ac6371", "#d99498", "#9f7d72"],
  rose: ["#be526f", "#dc8295", "#b98095"],
  bold: ["#b82246", "#ca6b82", "#9b527f"],
  smokey: ["#99586a", "#b77e8b", "#51435f"],
};
const SHADES = {
  lip: [
    { hex: "#ac6371", en: "Mauve", ar: "موف" },
    { hex: "#b82246", en: "Crimson", ar: "قرمزي" },
    { hex: "#be526f", en: "Rosewood", ar: "خشب الورد" },
    { hex: "#8c3045", en: "Berry", ar: "توتي" },
    { hex: "#d67b63", en: "Coral", ar: "مرجاني" },
    { hex: "#6c3547", en: "Plum", ar: "برقوقي" },
  ],
  blush: [
    { hex: "#d99498", en: "Petal", ar: "بتلة" },
    { hex: "#d67686", en: "Pink", ar: "وردي" },
    { hex: "#e89b76", en: "Peach", ar: "خوخي" },
    { hex: "#c45974", en: "Raspberry", ar: "توت العليق" },
    { hex: "#ae5b6b", en: "Dusty Rose", ar: "وردي مغبر" },
    { hex: "#c8764b", en: "Terracotta", ar: "تيراكوتا" },
  ],
  eye: [
    { hex: "#9f7d72", en: "Taupe", ar: "توبي" },
    { hex: "#51435f", en: "Smoke", ar: "دخاني" },
    { hex: "#b98095", en: "Lilac Rose", ar: "ليلكي وردي" },
    { hex: "#a47743", en: "Bronze", ar: "برونزي" },
    { hex: "#527c76", en: "Teal", ar: "أزرق مخضر" },
    { hex: "#694b9a", en: "Violet", ar: "بنفسجي" },
  ],
};
export default function Studio() {
  const transfer=useContext(StudioTransfer);
  const [match,setMatch]=useState(()=>transfer.current);
  const [reviewOpen, setReviewOpen] = useState(false);
  const { tr, lang } = useI18n();
  const { isSignedIn, user } = useUser();
  const qc = useQueryClient();
  const { toast } = useToast();
  const looks = useListMakeupLooks({
    query: { enabled: !!isSignedIn, queryKey: getListMakeupLooksQueryKey() },
  });
  const saveLook = useSaveMakeupLook();
  const delLook = useDeleteMakeupLook();
  const initialPreset = (() => {
    const q = new URLSearchParams(window.location.search).get("look");
    return q && PRESETS[q] ? q : "natural";
  })();
  const [preset, setPreset] = useState(match?null:initialPreset);
  const [look, setLook] = useState(() => {
    if(match)return normalizeLook(recommendedLook(match.shades));
    const [l, b, e] = PRESETS[initialPreset];
    return normalizeLook({
      lipColor: l,
      blushColor: b,
      eyeColor: e,
      intensity: 0.65,
      lipEnabled: true,
      blushEnabled: true,
      eyeEnabled: true,
    });
  });
  const [compare, setCompare] = useState(false);
  const [painting, setPainting] = useState(null);
  const [brushes, setBrushes] = useState({});
  const DEFAULT_BRUSH_SIZES = { foundation: 7, blush: 7, concealer: 4, highlighter: 3, contour: 5, eye: 3, lip: 2 };
  const [brushSizes, setBrushSizes] = useState(DEFAULT_BRUSH_SIZES);
  const [eraserSizes, setEraserSizes] = useState(DEFAULT_BRUSH_SIZES);
  const [erasing, setErasing] = useState(false);
  const [split, setSplit] = useState(50);
  const [lookName, setLookName] = useState("");
  const [editingLookId, setEditingLookId] = useState(null);
  const updateLook = useMutation({
    mutationFn: ({ id, data }) =>
      customFetch(`/api/beauty/looks/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  });
  const savingLook = saveLook.isPending || updateLook.isPending;
  const fileRef = useRef(null);
  const preview = useStudioPreview(look, brushes, compare, split);
  const { mode, status, img, mesh, liveFaces, canvasRef, videoRef } = preview;
  // Consume the portrait in memory only, never in the URL or browser storage.
  useEffect(()=>{
    transfer.current=null;
    if(match)void preview.openPhoto(match.image);
  },[match,transfer]);
  const [canPin, setCanPin] = useState(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Tall portraits must scroll away so the controls remain reachable.
    const measure = () => {
      const limit = window.innerWidth >= 1024 ? window.innerHeight - 240 : window.innerHeight * 0.55;
      setCanPin(canvas.clientHeight > 0 && canvas.clientHeight <= limit);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [mode, canvasRef]);
  const [undoHistory, setUndoHistory] = useState([]);
  const lastAdjustment = useRef(null);
  const remember = (adjustment) => {
    const now = performance.now();
    const last = lastAdjustment.current;
    lastAdjustment.current = adjustment ? { key: adjustment, time: now } : null;
    if (adjustment && last?.key === adjustment && now - last.time < 450) return;
    setUndoHistory((history) => [...history, { look, brushes, preset }]);
  };
  const resetUndo = () => {
    lastAdjustment.current = null;
    setUndoHistory([]);
  };
  const undo = () => {
    const previous = undoHistory.at(-1);
    if (!previous) return;
    lastAdjustment.current = null;
    setUndoHistory((history) => history.slice(0, -1));
    setLook(previous.look);
    setBrushes(previous.brushes);
    setPreset(previous.preset);
    if (painting && erasing && !previous.brushes[painting]?.some((stroke) => !stroke.erase))
      setPainting(null);
  };
  const applyPreset = (k) => {
    if (preset === k) return;
    remember();
    const [l, b, e] = PRESETS[k];
    setPreset(k);
    setPainting(null);
    setBrushes({});
    setLook((o) => ({
      ...o,
      ...EXTRA_DEFAULTS,
      ...presetIntensities(),
      intensity: 0.65,
      lipColor: l,
      blushColor: b,
      eyeColor: e,
      lipEnabled: true,
      blushEnabled: true,
      eyeEnabled: true,
    }));
  };
  const patch = (changes) => {
    const keys = Object.keys(changes);
    if (keys.every((key) => look[key] === changes[key])) return;
    remember(keys.find((key) => key.endsWith("Intensity") || key === "teethWhitening"));
    setPreset(null);
    setLook((current) => ({ ...current, ...changes }));
  };
  const effectToggles = Object.keys(EFFECT_INTENSITY);
  const hasMakeup = look.teethWhitening > 0 || effectToggles.some((key) => look[key]);
  const clearMakeup = () => {
    remember();
    setPainting(null);
    setBrushes({});
    setPreset(null);
    setLook((current) => {
      const cleared = { ...current, teethWhitening: 0 };
      for (const key of effectToggles) cleared[key] = false;
      return cleared;
    });
  };
  const openPhoto = (src, savedBrushes = {}) => {
    setMatch(null);
    resetUndo();
    setPainting(null);
    setBrushes(savedBrushes);
    return preview.openPhoto(src);
  };
  const onFile = (f) => {
    if (!f) return;
    if (!ACCEPTED.includes(f.type) || f.size > 15 * 1024 * 1024) {
      toast({
        title: tr("Choose a JPG, PNG or WebP up to 15 MB.", "اختاري JPG أو PNG أو WebP حتى 15 ميغابايت."),
        variant: "destructive",
      });
      return;
    }
    const url = URL.createObjectURL(f);
    void openPhoto(url).finally(() => setTimeout(() => URL.revokeObjectURL(url), 2000));
  };
  const startLive = () => {
    setMatch(null);
    resetUndo();
    setPainting(null);
    setBrushes({});
    return preview.startLive();
  };
  const captureLive = () => {
    const photo = preview.captureLivePhoto();
    if (photo) void openPhoto(photo);
  };
  const clear = () => {
    setMatch(null);
    resetUndo();
    setPainting(null);
    setBrushes({});
    setCompare(false);
    preview.clearPreview();
  };
  const canDownload = !!img && (!!mesh || Object.values(brushes).some((strokes) => strokes?.length));
  const download = () => {
    if (!img || !canDownload) return;
    const c = document.createElement("canvas");
    const ratio = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.round(img.naturalWidth * ratio);
    c.height = Math.round(img.naturalHeight * ratio);
    const ctx = c.getContext("2d");
    drawScene(ctx, img, c.width, c.height, mesh, look, null, brushes);
    downloadDataUrl(c.toDataURL("image/png"), "lumera-look.png");
  };
  const previewKey = (id) => lookPreviewKey(user?.id ?? "", id);
  const openSavedLook = (saved) => {
    resetUndo();
    setPreset(null);
    setLook(normalizeLook(saved));
    setLookName(saved.name);
    setEditingLookId(saved.id);
    setPainting(null);
    setBrushes({});
    try {
      const raw = localStorage.getItem(previewKey(saved.id));
      if (raw) {
        const preview = JSON.parse(raw);
        const legacy = preview.strokes
          ?.filter((points) => points.length)
          .map((points) => ({
            points,
            size: 0.065,
            color: saved.foundationColor ?? EXTRA_DEFAULTS.foundationColor,
          }));
        void openPhoto(preview.image, preview.brushes ?? (legacy?.length ? { foundation: legacy } : {}));
        return;
      }
    } catch {
      // Settings can still be applied when the browser denies local storage.
    }
    if (mode === "none") void openPhoto(`${import.meta.env.BASE_URL}images/hero-natural-closeup.webp`);
  };
  const brushControls = (effect, label) => {
    const active = painting === effect;
    const isManual = !!brushes[effect];
    const eraseActive = active && erasing;
    const size = eraseActive ? eraserSizes[effect] : brushSizes[effect];
    const sizeLabel = eraseActive ? tr("Eraser size", "حجم الممحاة") : tr("Brush size", "حجم الفرشاة");
    return (
      <div className="mt-3 space-y-2 border-t pt-3">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={active && !erasing ? "default" : "outline"}
            aria-pressed={active && !erasing}
            disabled={mode !== "photo" || !img}
            onClick={() => {
              if (active && !erasing) {
                setPainting(null);
                return;
              }
              setErasing(false);
              setCompare(false);
              setPainting(effect);
            }}
          >
            <Pencil />
            {active && !erasing ? tr("Done painting", "إنهاء الرسم") : label}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={eraseActive ? "default" : "outline"}
            aria-pressed={eraseActive}
            disabled={mode !== "photo" || !img || !brushes[effect]?.some((stroke) => !stroke.erase)}
            onClick={() => {
              if (eraseActive) {
                setPainting(null);
                return;
              }
              setCompare(false);
              setErasing(true);
              setPainting(effect);
            }}
          >
            <Eraser />
            {eraseActive ? tr("Done erasing", "إنهاء المسح") : tr("Eraser", "ممحاة")}
          </Button>
          {isManual && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                remember();
                if (active) setPainting(null);
                setBrushes((current) => ({ ...current, [effect]: undefined }));
              }}
            >
              {tr("Auto apply", "تطبيق تلقائي")}
            </Button>
          )}
        </div>
        <label className="block text-xs text-muted-foreground">
          {sizeLabel} · {size}%
          <input
            type="range"
            min={2}
            max={20}
            value={size}
            className="block w-full accent-primary"
            aria-label={`${label}: ${sizeLabel}`}
            onChange={(event) => {
              const value = Number(event.target.value);
              const updateSize = eraseActive ? setEraserSizes : setBrushSizes;
              updateSize((current) => ({ ...current, [effect]: value }));
            }}
          />
        </label>
        {active && (
          <p className="text-xs text-muted-foreground">
            {eraseActive
              ? tr("Drag over the makeup you want to erase.", "مرّري الممحاة فوق المكياج الذي تريدين إزالته.")
              : tr(
                  "Choose a shade or Custom, then drag on the photo.",
                  "اختاري لونًا جاهزًا أو مخصصًا واسحبي على الصورة.",
                )}
          </p>
        )}
      </div>
    );
  };
  const stopEditingLook = () => {
    setEditingLookId(null);
    setLookName("");
  };
  const onSaveLook = async () => {
    const name = lookName.trim();
    if (!name || savingLook) return;
    const data = { name, ...roundedStrengths(look) };
    try {
      const saved =
        editingLookId === null
          ? await saveLook.mutateAsync({ data })
          : await updateLook.mutateAsync({ id: editingLookId, data });
      if (img && user) {
        try {
          const image = sourceToJpeg(img, img.naturalWidth, img.naturalHeight, 900);
          localStorage.setItem(previewKey(saved.id), JSON.stringify({ image, brushes }));
        } catch {
          toast({
            title: tr(
              "Look saved, but the browser could not save its preview.",
              "تم حفظ اللوك، لكن المتصفح لم يتمكّن من حفظ صورته.",
            ),
          });
        }
      }
      if (editingLookId === null) setReviewOpen(true);
      stopEditingLook();
      invalidateBeauty(qc, ["looks", "summary"]);
      toast({ title: tr("Look saved", "تم حفظ اللوك") });
    } catch (error) {
      toast({ title: apiErrorMessage(error, tr), variant: "destructive" });
    }
  };
  const statusText = {
    empty: tr("Choose a photo or start your camera.", "اختاري صورة أو شغّلي الكاميرا."),
    loading: tr("Loading the face model…", "جارٍ تحميل نموذج الوجه…"),
    detecting: tr("Finding facial landmarks…", "جارٍ تحديد ملامح الوجه…"),
    ready: tr("Face found. Makeup follows 478 landmarks.", "تم العثور على الوجه. يتبع المكياج 478 نقطة."),
    none: tr(
      "No face found. Try a clear, front-facing, well-lit photo.",
      "لم يُعثر على وجه. جرّبي صورة واضحة ومواجهة وجيدة الإضاءة.",
    ),
    multiple: tr(
      "More than one face found. Choose a photo with only you in it.",
      "تم العثور على أكثر من وجه. اختاري صورة لكِ وحدك.",
    ),
    model: tr(
      "The face model could not load. Check your connection and try again.",
      "تعذّر تحميل نموذج الوجه. تحققي من الاتصال وحاولي مجددًا.",
    ),
    "camera-error": tr(
      "The camera could not start or permission was declined. You can upload a photo instead.",
      "تعذّر تشغيل الكاميرا أو رُفض الإذن. يمكنكِ رفع صورة بدلًا من ذلك.",
    ),
  };
  const liveMsg =
    mode === "live" && status === "ready" && liveFaces !== null && liveFaces !== 1
      ? liveFaces === 0
        ? tr("No face in view.", "لا يوجد وجه في الإطار.")
        : tr("Only one face at a time, please.", "وجه واحد فقط من فضلك.")
      : null;
  const isError = ["none", "multiple", "model", "camera-error"].includes(status);
  return (
    <Container>
      <LoadingProgress
        compact
        delay={100}
        pace={3500}
        pending={mode === "live" && status === "loading"}
        success={status === "ready"}
        ar={lang === "ar"}
        label={statusText[status]}
      />
      <PageHeader
        title={tr("Makeup", "استوديو")}
        em={tr("studio", "المكياج")}
      >
        <span className="flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-xs text-primary">
          <Lock className="h-3.5 w-3.5" />
          {tr("Runs on your device. Nothing is uploaded.", "يعمل على جهازك. لا يُرفع شيء.")}
        </span>
      </PageHeader>

      <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_.75fr]">
        <div className={cn("max-lg:contents lg:self-start", canPin && "lg:sticky lg:top-20")}>
          <div
            className={cn(
              "relative overflow-hidden rounded-[2rem] bg-[var(--aubergine)]",
              mode !== "none" && canPin &&
                "max-lg:sticky max-lg:top-[4.5rem] max-lg:z-30 max-lg:shadow-[0_18px_40px_-22px_rgba(42,29,44,.6)]",
            )}
            data-testid="preview-studio"
            aria-busy={status === "loading" || status === "detecting"}
          >
            <video ref={videoRef} playsInline muted className="hidden" />
            {mode === "none" ? (
              <div className="studio-welcome">
                <img src={import.meta.env.BASE_URL+"images/editorial/makeup.jpg"} alt=""/>
                <div>
                  <h2 className="font-display">
                    {tr("Try a look","جرّبي إطلالة جديدة")}
                  </h2>
                  <p>
                    {tr("Face the camera in good light", "واجهي الكاميرا في إضاءة جيدة")}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button
                    className="h-11 rounded-full px-5"
                    onClick={() => fileRef.current?.click()}
                    data-testid="button-studio-upload"
                  >
                    <ImageUp />
                    {tr("Upload photo", "رفع صورة")}
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 rounded-full px-5"
                    onClick={() => void startLive()}
                    data-testid="button-studio-camera"
                  >
                    <Camera />
                    {tr("Live camera", "كاميرا مباشرة")}
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-11 rounded-full px-5"
                    onClick={() =>
                      void openPhoto(`${import.meta.env.BASE_URL}images/hero-natural-closeup.webp`)
                    }
                    data-testid="button-studio-sample"
                  >
                    {tr("Use sample", "تجربة صورة جاهزة")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="relative w-full">
                <canvas
                  ref={canvasRef}
                  className={cn(
                    "block h-auto w-full",
                    mode === "live" && "-scale-x-100",
                    painting && "touch-none cursor-crosshair",
                  )}
                  onPointerDown={(event) => {
                    if (!painting || !event.isPrimary || event.button !== 0) return;
                    remember();
                    setPreset(null);
                    if (!erasing) setLook((current) => ({ ...current, [`${painting}Enabled`]: true }));
                    event.currentTarget.setPointerCapture(event.pointerId);
                    const rect = event.currentTarget.getBoundingClientRect();
                    const point = [
                      (event.clientX - rect.left) / rect.width,
                      (event.clientY - rect.top) / rect.height,
                    ];
                    setBrushes((current) => ({
                      ...current,
                      [painting]: [
                        ...(current[painting] ?? []),
                        {
                          points: [point],
                          size: (erasing ? eraserSizes : brushSizes)[painting] / 100,
                          erase: erasing,
                          color: look[`${painting}Color`],
                        },
                      ],
                    }));
                  }}
                  onPointerMove={(event) => {
                    if (!painting || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const point = [
                      Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
                      Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
                    ];
                    setBrushes((current) => {
                      const strokes = current[painting];
                      const last = strokes?.at(-1);
                      if (!strokes || !last) return current;
                      return {
                        ...current,
                        [painting]: [...strokes.slice(0, -1), { ...last, points: [...last.points, point] }],
                      };
                    });
                  }}
                  data-testid="canvas-studio"
                />
                {mode === "photo" && img && status === "detecting" && (
                  <div className="studio-scan" role="status">
                    <span>{tr("Mapping your features…", "جارٍ تحديد ملامح الوجه…")}</span>
                  </div>
                )}
                {compare && mesh && mode === "photo" && (
                  <>
                    <span className="absolute left-4 top-4 rounded-full bg-[#fcfaf8] px-3 py-1 text-[11px] font-bold tracking-[.16em] text-[#211b13]">
                      {tr("BEFORE", "قبل")}
                    </span>
                    <span className="absolute right-4 top-4 rounded-full bg-[#282119] px-3 py-1 text-[11px] font-bold tracking-[.16em] text-[#fcfaf8]">
                      {tr("AFTER", "بعد")}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={split}
                      onChange={(e) => setSplit(Number(e.target.value))}
                      aria-label={tr("Compare before and after", "قارني قبل وبعد")}
                      className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                      dir="ltr"
                      data-testid="slider-studio-compare"
                    />
                  </>
                )}
                {liveMsg && (
                  <div className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-black/55 px-4 py-2 text-xs text-white backdrop-blur">
                    {liveMsg}
                  </div>
                )}
                <button
                  type="button"
                  onClick={clear}
                  className="absolute end-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-[#fcfaf8]/90 text-[#211e19] shadow"
                  style={compare ? { top: "3.25rem" } : undefined}
                  aria-label={tr("Remove photo", "إزالة الصورة")}
                  data-testid="button-studio-clear"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 max-lg:mt-0">
            <p
              role="status"
              className={cn("me-auto text-sm", (status === "empty" || status === "ready" || status === "detecting") && "sr-only", isError ? "text-destructive" : "text-muted-foreground")}
              data-testid="status-studio"
            >
              {statusText[status]}
            </p>
            {isError && mode === "photo" && img && status !== "model" && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => fileRef.current?.click()}
              >
                <ImageUp />
                {tr("Choose another photo", "اختاري صورة أخرى")}
              </Button>
            )}
            {status === "model" && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => (mode === "live" ? void startLive() : img && void openPhoto(img.src))}
                data-testid="button-retry-model"
              >
                <RotateCcw />
                {tr("Retry", "إعادة المحاولة")}
              </Button>
            )}
            {mode === "live" && status === "ready" && (
              <Button
                size="sm"
                className="rounded-full"
                onClick={captureLive}
                data-testid="button-studio-capture"
              >
                <Aperture />
                {tr("Capture photo", "التقاط صورة")}
              </Button>
            )}
            {mode !== "none" && (
              <>
                <Button
                  variant={compare ? "default" : "outline"}
                  size="sm"
                  className="rounded-full"
                  disabled={!mesh && mode === "photo"}
                  onClick={() => {
                    setPainting(null);
                    setCompare((c) => !c);
                  }}
                  aria-pressed={compare}
                  data-testid="button-studio-compare"
                >
                  <SplitSquareHorizontal />
                  {tr("Before / after", "قبل / بعد")}
                </Button>
                {mode === "photo" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    disabled={!canDownload}
                    onClick={download}
                    data-testid="button-studio-download"
                  >
                    <Download />
                    {tr("Download", "تنزيل")}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  onClick={() => fileRef.current?.click()}
                  data-testid="button-studio-replace"
                >
                  <ImageUp />
                  {tr("New photo", "صورة جديدة")}
                </Button>
                {mode === "photo" && (
                  <Button variant="ghost" size="sm" className="rounded-full" onClick={() => void startLive()}>
                    <Camera />
                    {tr("Live", "مباشر")}
                  </Button>
                )}
              </>
            )}
          </div>
          {compare && mode === "live" && (
            <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground" dir="ltr">
              <span>{tr("After", "بعد")}</span>
              <Slider
                value={[split]}
                min={0}
                max={100}
                onValueChange={(v) => setSplit(v[0])}
                className="flex-1"
                aria-label={tr("Compare before and after", "قارني قبل وبعد")}
                data-testid="slider-studio-compare-live"
              />
              <span>{tr("Before", "قبل")}</span>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
            data-testid="input-studio-file"
          />
          <p className="mt-3 text-xs text-muted-foreground">
            {tr(
              "Shades may vary with lighting and skin tone.", "قد تختلف الدرجات حسب الإضاءة ولون البشرة.",
            )}
          </p>
        </div>

        <aside className="space-y-5">
          {match&&<StudioShades shades={match.shades} look={look} patch={patch}/>}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">{tr("Preset looks", "إطلالات جاهزة")}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={!undoHistory.length}
                onClick={undo}
                data-testid="button-undo-makeup"
              >
                <RotateCcw aria-hidden="true" />
                {tr("Undo", "تراجع")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={!hasMakeup}
                onClick={clearMakeup}
                data-testid="button-clear-makeup"
              >
                <X aria-hidden="true" /> {tr("Clear makeup", "إزالة المكياج")}
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {Object.entries(PRESETS).map(([k, cols]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => applyPreset(k)}
                  aria-pressed={preset === k}
                  data-testid={`button-preset-${k}`}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-3 py-3 text-start text-sm transition",
                    preset === k
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:border-[var(--orchid)]",
                  )}
                >
                  <span className="flex -space-x-1.5 rtl:space-x-reverse">
                    {cols.map((c) => (
                      <span
                        key={c}
                        className="h-4 w-4 rounded-full ring-2 ring-card"
                        style={{ background: c }}
                      />
                    ))}
                  </span>
                  {
                    {
                      natural: tr("Natural Glow", "إشراقة طبيعية"),
                      rose: tr("Soft Rose", "وردي ناعم"),
                      bold: tr("Bold Glam", "جرأة لافتة"),
                      smokey: tr("Smokey", "دخانية"),
                    }[k]
                  }
                </button>
              ))}
            </div>
          </section>
          <ControlGroup
            id="base"
            title={tr("Face base", "أساس الوجه")}
            hint={tr("Even tone, brighten under-eyes", "توحيد اللون وإشراق تحت العينين")}
            count={[look.foundationEnabled, look.concealerEnabled].filter(Boolean).length}
            defaultOpen={false}
          >
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="foundationEnabled"
              colorKey="foundationColor"
              label={tr("Foundation", "كريم الأساس")}
              shades={EXTRA_SHADES.foundation}
              toneGrid
            >
              <StylePicker
                label={tr("Coverage", "درجة التغطية")}
                value={look.foundationCoverage}
                testid="button-coverage"
                onChange={(v) => patch({ foundationCoverage: v, foundationEnabled: true })}
                options={[
                  { value: "light", label: tr("Light", "خفيفة") },
                  { value: "medium", label: tr("Medium", "متوسطة") },
                  { value: "full", label: tr("Full", "كاملة") },
                ]}
              />
              {brushControls("foundation", tr("Foundation brush", "فرشاة كريم الأساس"))}
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="concealerEnabled"
              colorKey="concealerColor"
              label={tr("Concealer", "خافي العيوب")}
              shades={EXTRA_SHADES.concealer}
              toneGrid
            >
              {brushControls("concealer", tr("Concealer brush", "فرشاة خافي العيوب"))}
            </ShadeRow>
          </ControlGroup>
          <ControlGroup
            id="touch-up"
            title={tr("Touch-up", "لمسات نهائية")}
            hint={tr("Whiten visible teeth", "تبييض الأسنان الظاهرة")}
            count={look.teethWhitening > 0 ? 1 : 0}
            defaultOpen
          >
            <div className="space-y-3 rounded-2xl border bg-card p-4">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="studio-teeth">{tr("Teeth whitening", "تبييض الأسنان")}</label>
                <span>{Math.round(look.teethWhitening * 100)}%</span>
              </div>
              <input
                id="studio-teeth"
                type="range"
                min={0}
                max={100}
                value={Math.round(look.teethWhitening * 100)}
                className="w-full accent-primary"
                onChange={(e) => patch({ teethWhitening: Number(e.target.value) / 100 })}
              />
            </div>
          </ControlGroup>

          <ControlGroup
            id="definition"
            title={tr("Definition", "التحديد")}
            hint={tr("Lips, cheeks, sculpt and glow", "الشفاه والخدود والنحت والإشراقة")}
            count={
              [look.lipEnabled, look.blushEnabled, look.contourEnabled, look.highlighterEnabled].filter(
                Boolean,
              ).length
            }
          >
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="lipEnabled"
              colorKey="lipColor"
              label={tr("Lipstick", "أحمر الشفاه")}
              shades={SHADES.lip}
            >
              {brushControls("lip", tr("Lip brush", "فرشاة الشفاه"))}
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="blushEnabled"
              colorKey="blushColor"
              label={tr("Blush", "أحمر الخدود")}
              shades={SHADES.blush}
            >
              {brushControls("blush", tr("Blush brush", "فرشاة أحمر الخدود"))}
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="contourEnabled"
              colorKey="contourColor"
              label={tr("Contour", "كونتور")}
              shades={EXTRA_SHADES.contour}
            >
              {brushControls("contour", tr("Contour brush", "فرشاة الكونتور"))}
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="highlighterEnabled"
              colorKey="highlighterColor"
              label={tr("Highlighter", "هايلايتر")}
              shades={EXTRA_SHADES.highlighter}
            >
              {brushControls("highlighter", tr("Highlighter brush", "فرشاة الهايلايتر"))}
            </ShadeRow>
          </ControlGroup>
          <ControlGroup
            id="eyes"
            title={tr("Eyes", "العيون")}
            hint={tr("Shadow, liner and lashes", "ظلال العيون ومحدّد العين والرموش")}
            count={[look.eyeEnabled, look.eyelinerEnabled, look.lashesEnabled].filter(Boolean).length}
          >
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="eyeEnabled"
              colorKey="eyeColor"
              label={tr("Eyeshadow", "ظلال العيون")}
              shades={SHADES.eye}
            >
              {brushControls("eye", tr("Eyeshadow brush", "فرشاة ظلال العيون"))}
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="eyelinerEnabled"
              colorKey="eyelinerColor"
              label={tr("Eyeliner", "آيلاينر")}
              shades={EXTRA_SHADES.eyeliner}
            >
              <StylePicker
                label={tr("Liner style", "شكل الآيلاينر")}
                value={look.eyelinerStyle}
                testid="button-liner"
                onChange={(v) => patch({ eyelinerStyle: v, eyelinerEnabled: true })}
                options={[
                  { value: "thin", label: tr("Thin", "رفيع") },
                  { value: "classic", label: tr("Classic", "كلاسيكي") },
                  { value: "winged", label: tr("Winged", "مجنّح") },
                  { value: "catEye", label: tr("Cat eye", "عين القطة") },
                  { value: "smoky", label: tr("Smoky", "دخاني") },
                  { value: "graphic", label: tr("Graphic", "جرافيك") },
                ]}
              />
            </ShadeRow>
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="lashesEnabled"
              colorKey="lashesColor"
              label={tr("Lashes", "رموش")}
              shades={EXTRA_SHADES.lashes}
            >
              <StylePicker
                label={tr("Lash style", "شكل الرموش")}
                value={look.lashesStyle}
                testid="button-lashes"
                onChange={(v) => patch({ lashesStyle: v, lashesEnabled: true })}
                options={[
                  { value: "natural", label: tr("Natural", "طبيعية") },
                  { value: "wispy", label: tr("Wispy", "متفرقة") },
                  { value: "volume", label: tr("Volume", "كثيفة") },
                  { value: "catEye", label: tr("Cat eye", "عين القطة") },
                  { value: "doll", label: tr("Doll", "دمية") },
                ]}
              />
            </ShadeRow>
          </ControlGroup>
          <ControlGroup
            id="brows"
            title={tr("Eyebrows", "الحواجب")}
            hint={tr("Fill, shape and strength", "التعبئة والشكل والقوة")}
            count={look.browsEnabled ? 1 : 0}
          >
            <ShadeRow
              look={look}
              onChange={patch}
              enabledKey="browsEnabled"
              colorKey="browsColor"
              label={tr("Brows", "حواجب")}
              shades={EXTRA_SHADES.brows}
            >
              <StylePicker
                label={tr("Brow style", "شكل الحاجب")}
                value={look.browsStyle}
                testid="button-brows"
                onChange={(v) => patch({ browsStyle: v, browsEnabled: true })}
                options={[
                  { value: "natural", label: tr("Natural", "طبيعي") },
                  { value: "defined", label: tr("Defined", "محدد") },
                  { value: "feathered", label: tr("Feathered", "منفوش") },
                ]}
              />
            </ShadeRow>
          </ControlGroup>

          <section className="rounded-[1.6rem] bg-[#f7f2e8] p-5 dark:bg-card">
            <p className="eyebrow">{tr("Saved looks", "الإطلالات المحفوظة")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {tr(
                "Look settings are saved to your account. Preview photos stay in this browser.",
                "تُحفظ إعدادات اللوك في حسابك، وتبقى صور المعاينة في هذا المتصفح.",
              )}
            </p>
            {!isSignedIn ? (
              <div className="mt-4">
                <SignInPrompt
                  compact
                  title={tr("Keep your favorite shades", "احتفظي بألوانك المفضلة")}
                  body={tr(
                    "Sign in to save looks. The studio itself keeps working without an account.",
                    "سجّلي الدخول لحفظ الإطلالات. يستمر الاستوديو بالعمل دون حساب.",
                  )}
                />
              </div>
            ) : (
              <>
                <form
                  className="mt-4 flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveLook();
                  }}
                >
                  <label htmlFor="look-name" className="w-full text-sm font-medium">{tr("Look name", "اسم الإطلالة")}<RequiredMark /></label>
                  <Input
                    id="look-name"
                    required
                    pattern=".*\S.*"
                    value={lookName}
                    onChange={(e) => setLookName(e.target.value)}
                    maxLength={100}
                    placeholder={tr("Name this look", "سمّي هذه الإطلالة")}
                    className="rounded-full bg-card"
                    data-testid="input-look-name"
                  />
                  <Button
                    type="submit"
                    className="rounded-full"
                    disabled={!lookName.trim() || savingLook}
                    data-testid="button-save-look"
                  >
                    <Save />
                    {editingLookId === null ? tr("Save", "حفظ") : tr("Save changes", "حفظ التعديلات")}
                  </Button>
                  {editingLookId !== null && (
                    <Button type="button" variant="ghost" disabled={savingLook} onClick={stopEditingLook}>
                      {tr("Cancel edit", "إلغاء التعديل")}
                    </Button>
                  )}
                </form>
                <div className="mt-4 space-y-2">
                  {looks.isLoading && <Skel className="h-14" />}
                  {looks.data?.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      {tr("No saved looks yet.", "لا توجد إطلالات محفوظة بعد.")}
                    </p>
                  )}
                  {looks.data?.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center gap-3 rounded-2xl bg-card px-3 py-2.5"
                      data-testid={`row-look-${l.id}`}
                    >
                      <button
                        type="button"
                        className="flex flex-1 items-center gap-3 text-start"
                        disabled={savingLook}
                        onClick={() => openSavedLook(l)}
                        data-testid={`button-apply-look-${l.id}`}
                      >
                        <span className="flex -space-x-1.5 rtl:space-x-reverse">
                          {[l.lipColor, l.blushColor, l.eyeColor].map((c, i) => (
                            <span
                              key={i}
                              className="h-5 w-5 rounded-full ring-2 ring-card"
                              style={{ background: c }}
                            />
                          ))}
                        </span>
                        <span className="truncate text-sm text-primary">{l.name}</span>
                      </button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={savingLook}
                        aria-label={tr("Edit look", "تعديل اللوك")}
                        title={tr("Edit look", "تعديل اللوك")}
                        onClick={() => openSavedLook(l)}
                      >
                        <Pencil />
                        {tr("Edit", "تعديل")}
                      </Button>
                      <button
                        type="button"
                        className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label={tr("Delete look", "حذف الإطلالة")}
                        data-testid={`button-delete-look-${l.id}`}
                        disabled={savingLook || editingLookId === l.id}
                        onClick={() => {
                          if (window.confirm(tr(`Delete "${l.name}"?`, `حذف "${l.name}"؟`)))
                            delLook.mutate(
                              { id: l.id },
                              {
                                onSuccess: () => {
                                  try {
                                    localStorage.removeItem(previewKey(l.id));
                                  } catch {}
                                  invalidateBeauty(qc, ["looks", "summary"]);
                                },
                                onError: (e) =>
                                  toast({ title: apiErrorMessage(e, tr), variant: "destructive" }),
                              },
                            );
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </aside>
      </div>
      <ExperienceReview open={reviewOpen} onClose={() => setReviewOpen(false)} experience="Saved Looks" />
    </Container>
  );
}
