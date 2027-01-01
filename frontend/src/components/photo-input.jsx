import { RequiredMark } from "./field-label";
import { LoadingProgress } from "@/components/loading-progress";
import { useEffect, useRef, useState } from "react";
import { Camera, ImageUp, X, Aperture } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/utils/i18n";
import { fileToJpeg, sourceToJpeg } from "@/utils/image";
/** Camera capture that only asks permission on explicit click and always stops tracks. */
export function CameraCapture({ onCapture, onClose, facing = "user", fullFrame = false }) {
  const { tr, lang } = useI18n();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => stop, []);
  const start = async () => {
    setState("starting");
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState("live");
    } catch (e) {
      stop();
      setState("error");
      setError(
        e.name === "NotAllowedError"
          ? tr(
              "Camera permission was declined. You can upload a photo instead.",
              "تم رفض إذن الكاميرا. يمكنكِ رفع صورة بدلًا من ذلك.",
            )
          : tr("The camera could not be started on this device.", "تعذّر تشغيل الكاميرا على هذا الجهاز."),
      );
    }
  };
  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const url = sourceToJpeg(v, v.videoWidth, v.videoHeight);
    stop();
    onCapture(url);
  };
  return (
    <div className="rounded-2xl border bg-[var(--aubergine)] p-3 text-[#fcfaf8]">
      <div className={`relative overflow-hidden rounded-xl bg-black/40 ${fullFrame && state === "live" ? "" : "aspect-[4/3]"}`}>
        <LoadingProgress
          compact
          pending={state === "starting"}
          success={state === "live"}
          ar={lang === "ar"}
          label={tr("Starting camera…", "جارٍ تشغيل الكاميرا…")}
          pace={2000}
          delay={200}
        />
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full ${fullFrame ? "h-auto" : "h-full object-cover"} ${facing === "user" ? "-scale-x-100" : ""} ${state === "live" ? "block" : "hidden"}`}
        />
        {state !== "live" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-[#ebd6aa]">
            {state === "error"
              ? error
              : tr(
                  "Your camera stays off until you press start.",
                  "تبقى الكاميرا مطفأة حتى تضغطي على البدء.",
                )}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {state !== "live" ? (
          <Button
            type="button"
            size="sm"
            className="rounded-full bg-[#ebd6aa] text-[#242321] hover:bg-white"
            onClick={start}
            disabled={state === "starting"}
            data-testid="button-start-camera"
          >
            <Camera />{" "}
            {state === "starting" ? tr("Starting…", "جارٍ التشغيل…") : tr("Start camera", "تشغيل الكاميرا")}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="rounded-full bg-[#ebd6aa] text-[#242321] hover:bg-white"
            onClick={capture}
            data-testid="button-capture"
          >
            <Aperture /> {tr("Capture", "التقاط")}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="rounded-full text-[#ebd6aa] hover:bg-white/10 hover:text-white"
          onClick={() => {
            stop();
            onClose();
          }}
          data-testid="button-close-camera"
        >
          <X /> {tr("Close camera", "إغلاق الكاميرا")}
        </Button>
      </div>
    </div>
  );
}
export function PhotoInput({ value, onChange, label, testId, required = false, facing = "user", scan=false, fullFrame=false }) {
  const { tr, lang } = useI18n();
  const [converting, setConverting] = useState(false);
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const pick = async (f) => {
    if (!f) return;
    setError("");
    try {
      setConverting(true);
      onChange(await fileToJpeg(f));
    } catch {
      setError(
        tr("Choose a JPG, PNG or WebP image up to 15 MB.", "اختاري صورة JPG أو PNG أو WebP حتى 15 ميغابايت."),
      );
    } finally {
      setConverting(false);
    }
  };
  if (camera)
    return (
      <CameraCapture
        fullFrame={fullFrame}
        facing={facing}
        onClose={() => setCamera(false)}
        onCapture={(u) => {
          onChange(u);
          setCamera(false);
        }}
      />
    );
  return (
    <div>
      <LoadingProgress
        compact
        pending={converting}
        success={!!value && !error}
        ar={lang === "ar"}
        label={tr("Preparing photo…", "جارٍ تجهيز الصورة…")}
        pace={1200}
        delay={200}
      />
      <p className="mb-2 text-sm font-medium text-primary">{label}{required && <RequiredMark />}</p>
      {value ? (
        <div className="relative overflow-hidden rounded-2xl border">
          <img
            src={value}
            alt={label}
            className={fullFrame ? "block h-auto w-full" : scan ? "max-h-96 w-full object-contain" : "max-h-72 w-full object-cover"}
            data-testid={`img-${testId}`}
          />
          {scan&&<span aria-hidden="true" className="portrait-sweep"/>}
          <button
            type="button"
            onClick={() => onChange(null)}
            data-testid={`button-remove-${testId}`}
            className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[#fcfaf8]/90 text-primary shadow"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">{tr("Remove photo", "إزالة الصورة")}</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            data-testid={`button-upload-${testId}`}
            className="lift flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#dfc99f] bg-[#f7f2e8]/60 px-4 py-8 text-sm text-primary dark:bg-muted"
          >
            <ImageUp className="h-5 w-5 text-[var(--rose)]" /> {tr("Upload a photo", "رفع صورة")}
          </button>
          <button
            type="button"
            onClick={() => setCamera(true)}
            data-testid={`button-camera-${testId}`}
            className="lift flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#dfc99f] bg-[#f7f2e8]/60 px-4 py-8 text-sm text-primary dark:bg-muted"
          >
            <Camera className="h-5 w-5 text-[var(--rose)]" /> {tr("Use camera", "استخدام الكاميرا")}
          </button>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
export function AiConsent({ checked, onChange, withPhoto = true, savesPhoto = false, testId }) {
  const { tr } = useI18n();
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border bg-[#f7f2e8]/70 p-4 text-sm leading-relaxed dark:bg-muted">
      <input
        type="checkbox" required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        data-testid={`checkbox-consent-${testId}`}
        className="mt-1 h-4 w-4 accent-[#242321]"
      />
      <span className="text-muted-foreground">
        <RequiredMark /> {savesPhoto
          ? tr(
              "I agree to send this photo and my answers to the AI provider. EVORA saves the photo with successful readings in my account. I can delete both from my history. This uses one monthly AI action.",
              "أوافق على إرسال الصورة وإجاباتي إلى مزوّد الذكاء الاصطناعي. يحفظ التطبيق الصورة مع التحليل الناجح في حسابي، ويمكنني حذفهما من السجل. يستخدم التحليل محاولة واحدة من رصيدي الشهري.",
            )
          : withPhoto
            ? tr(
                "I agree to send this photo and my answers to the configured AI provider for this one request. EVORA does not save the photo. Results are cosmetic observations, not a medical diagnosis, and uses one of my monthly AI actions.",
                "أوافق على إرسال هذه الصورة وإجاباتي إلى مزوّد الذكاء الاصطناعي المحدد لهذا الطلب فقط. لا تحفظ EVORA الصورة. النتائج ملاحظات تجميلية وليست تشخيصًا طبيًا، ويُخصم من رصيدي الشهري مقدار محاولة واحدة.",
              )
            : tr(
                "I agree to send my profile, shelf and latest analysis text to the configured AI provider to generate this routine. This uses one of my monthly AI actions and is not medical advice.",
                "أوافق على إرسال بيانات ملفي وقائمة منتجاتي ونص آخر تحليل إلى مزوّد الذكاء الاصطناعي المحدد لإنشاء هذا الروتين. تُحتسب محاولة واحدة من رصيدي الشهري. الروتين المقترح ليس نصيحة طبية.",
              )}
      </span>
    </label>
  );
}
