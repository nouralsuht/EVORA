import { RequiredMark } from "../components/field-label";
import { ColorStudio, CompleteColors, measureColors, colorError, colorRecord } from "@/components/color-studio";
import { validBudget } from "../utils/field-validation";
import { SkinMap } from "@/components/skin-map";
import { LoadingProgress } from "@/components/loading-progress";
import { ExperienceReview } from "@/components/experience-review";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useUser } from "@/customer";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Trash2, ScanLine, AlertTriangle, RotateCcw } from "lucide-react";
import {
  customFetch,
  useGetBeautySummary,
  useListSkinAnalyses,
  getListSkinAnalysesQueryKey,
  useSaveBeautyProfile,
  useAnalyzeSkin,
  useDeleteSkinAnalysis,
} from "@workspace/api-client-react";
import { Container } from "@/components/shell";
import { PageHeader, SignInPrompt, Skel, UsageMeter, EmptyState, ErrorCard } from "@/components/brand";
import { PhotoInput, AiConsent } from "@/components/photo-input";
import { skinHeading } from "@/utils/skin-heading";
import { skinObservation } from "@/utils/skin-observation";
import { clearSkinDraft, readSkinDraft, storeSkinDraft } from "@/utils/skin-draft";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useI18n, formatDate } from "@/utils/i18n";
import { apiErrorMessage, invalidateBeauty, isRetake } from "@/utils/api-helpers";
import { cn } from "@/utils/utils";
const EMPTY = {
  skinFeel: "",
  concerns: [],
  sensitivity: "",
  currentCare: "",
  lifestyle: "",
  safety: "",
  language: "en",
  budget: "",
  country: "",
};
function normalizeProfile(profile) {
  const saved = { ...EMPTY, ...profile };
  for (const key of Object.keys(EMPTY)) {
    if (typeof EMPTY[key] === "string" && typeof saved[key] !== "string") saved[key] = EMPTY[key];
  }
  if (!Array.isArray(saved.concerns)) saved.concerns = [];
  return saved;
}
function Chip({ active, onClick, children, testId }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={cn(
        "rounded-full border px-4 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-[#aa895c] bg-card text-primary hover:border-primary hover:bg-secondary dark:border-[#c4aa83]",
      )}
    >
      {children}
    </button>
  );
}
const featureIcons = {
  marks: <><ellipse cx="7" cy="8" rx="4" ry="3" fill="currentColor" fillOpacity=".3" /><ellipse cx="16" cy="15" rx="5" ry="4" fill="currentColor" fillOpacity=".5" /><circle cx="6" cy="17" r="1.5" /></>,
  spots: <path d="M2 16h4c3 0 2-8 6-8s3 8 6 8h4M12 3v2M5 6l2 2m12-2-2 2" />,
  texture: <path d="M2 7q3-4 6 0t6 0 8 0M2 12q3-4 6 0t6 0 8 0M2 17q3-4 6 0t6 0 8 0" />,
  pores: [5,12,19].flatMap(x => [5,12,19].map(y => <circle key={x+"-"+y} cx={x} cy={y} r={x===12 && y===12 ? 2.4 : 1.2} />)),
  eyes: <><path d="M2 10Q12-2 22 10Q12 22 2 10ZM5 17q7 6 14 0" /><circle cx="12" cy="10" r="3" /></>,
  lips: <path d="M2 12Q9 5 12 9Q15 5 22 12Q12 24 2 12ZM2 12q10 2 20 0M10 14l-1 2" />,
  flakes: <path d="M3 18h6q5 0 7-6l5 2q-1 3-4 4h4M4 11l3-3 3 3M13 6l3-3 3 3" />,
  shine: <path d="M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM18 2v6m-3-3h6" />,
  other: <circle cx="12" cy="12" r="8" />,
};
function AnalysisView({ a, image }) {
  const { title, reason } = skinHeading(a.skinType);
  const { tr, lang } = useI18n();
  const [selected, setSelected] = useState(null);

  const photoPanel = useRef(null);
  const colorsPanel = useRef(null);
  const observations = (a.observations ?? []).filter(item => skinObservation(item.name, tr).icon !== "texture");
  const mapped = observations.flatMap((item, index) =>
    image && ["slight", "noticeable"].includes(item.visibility) && item.regions?.length
      ? [{ ...skinObservation(item.name, tr), index, regions: item.regions }]
      : []);
  // Match each report marker to its face region independently of the UI theme.
  const colors = ["#fbc557", "#ff5776", "#89e3cd", "#8ad9ff", "#ceacff", "#faa3c9", "#6fe5ff", "#fff398"];
  const showRegion = (index) => {

    setSelected(index);
    photoPanel.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const vis = {
    not_visible: [tr("Not visible", "غير ظاهر"), "bg-muted text-muted-foreground"],
    slight: [tr("Slight", "خفيف"), "bg-[#eee6d6] text-[var(--rose)] dark:bg-muted"],
    noticeable: [
      tr("Noticeable", "ملحوظ"),
      "bg-[#ebd6aa] text-primary dark:bg-accent dark:text-accent-foreground",
    ],
    uncertain: [tr("Uncertain", "غير مؤكد"), "border border-dashed text-muted-foreground"],
  };
  if (a.usable === false)
    return (
      <div className="rounded-[1.6rem] border border-[var(--champagne)]/50 bg-[#fbf5ec] p-7 dark:bg-card">
        <RotateCcw className="h-5 w-5 text-[var(--champagne)]" />
        <h3 className="font-display mt-3 text-2xl text-primary">
          {tr("Please retake your photo", "يرجى إعادة التقاط الصورة")}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">{a.summary || a.limitations}</p>
      </div>
    );
  return (
    <article
      className="rise rounded-[1.6rem] border bg-card p-7 md:p-9"
      data-testid={`card-analysis-${a.id}`}
    >
      {a.colorAnalysis && <h2 className="font-display text-3xl mb-3">{tr("Complete analysis","التحليل الشامل")}</h2>}
      <p className="text-xs text-muted-foreground">{formatDate(a.createdAt, lang)}</p>
      <p className="eyebrow mt-4">{tr("Cosmetic skin type", "نوع بشرتك")}</p>
      <h3 className="font-display mt-1 text-3xl text-primary">{title || tr("Skin type not specified", "نوع البشرة غير محدد")}</h3>
      {reason && <p className="mt-1 text-sm italic leading-relaxed text-muted-foreground">{reason}</p>}
      <p className="mt-4 text-[1.05rem] leading-relaxed">{a.summary}</p>
      {a.colorAnalysis && <Button variant="outline" className="mt-4 rounded-full" onClick={()=>{
        colorsPanel.current?.focus({preventScroll:true});
        colorsPanel.current?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      }}>{tr("Jump to colors & makeup","انتقلي للألوان والمكياج")} <ArrowRight className="rotate-90"/></Button>}
      {image && (
        <section ref={photoPanel} className="mt-5 space-y-3">
          <SkinMap image={image} mapped={mapped} selected={selected} colors={colors} />
          {mapped.length ? (
            <>
              <div className="flex flex-wrap justify-center gap-2">
                {[{ index: null, label: tr("Original photo", "الصورة الأصلية") }, ...mapped].map(m => (
                  <button key={m.index ?? "all"} type="button" aria-pressed={selected === m.index}
                    onClick={() => { setSelected(selected === m.index ? null : m.index); }}
                    className="inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                    {m.index !== null && <span className="size-3 rounded-full border border-black/20" style={{ backgroundColor: colors[m.index % colors.length] }} />}
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="text-center text-xs text-muted-foreground">{tr("Select a detail to highlight its approximate location.", "اختاري ملاحظة لإظهار موقعها التقريبي على الصورة.")}</p>
              {selected !== null && <p aria-live="polite" className="text-center text-sm">{observations[selected]?.description}</p>}
            </>
          ) : <p className="text-center text-xs text-muted-foreground">{tr("No locations were recorded for this reading.", "لا توجد مواقع محددة لهذا التحليل.")}</p>}
        </section>
      )}
      {observations.length > 0 && (
        <section className="mt-7">
          <h4 className="text-lg font-semibold text-primary">{tr("What shows in your photo", "ما الذي يظهر في صورتك؟")}</h4>
          <p className="mt-1 text-sm text-muted-foreground">{tr("The rings represent three visibility levels (0%, 50%, 100%). They don’t measure severity or accuracy.", "توضّح الدوائر مدى ظهور كل سمة في الصورة (غير ظاهرة، خفيفة، ملحوظة). النسب لا تقيس شدّة المشكلة أو دقّة التحليل.")}</p>
          <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
            {observations.map((o, i) => {
              const { icon, label } = skinObservation(o.name, tr);
              const marker = mapped.find(m => m.index === i);
              const percent = { not_visible: 0, slight: 50, noticeable: 100 }[o.visibility];
              const [status, style] = vis[o.visibility] ?? vis.uncertain;
              return (
                <div key={i} className={cn("relative min-w-0 rounded-2xl border bg-background p-4", marker && "hover:border-primary", selected === i && "ring-2 ring-primary")}>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-[var(--rose)]">
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{featureIcons[icon]}</svg>
                    </span>
                    <strong className="text-sm leading-snug text-primary">{label}</strong>
                  </div>
                  <span className="mt-3 flex items-center gap-3">
                    <span dir="ltr" className="relative grid size-12 shrink-0 place-items-center text-[11px] font-semibold tabular-nums text-primary">
                      <svg aria-hidden="true" viewBox="0 0 48 48" className="absolute inset-0 size-full -rotate-90 text-[var(--rose)]" fill="none" stroke="currentColor" strokeWidth="4">
                        <circle cx="24" cy="24" r="21" opacity=".16" />
                        {percent > 0 && <circle cx="24" cy="24" r="21" pathLength="100" strokeDasharray={`${percent} 100`} strokeLinecap="round" />}
                      </svg>
                      {percent == null ? "—" : `${percent}%`}
                    </span>
                    <span className={cn("rounded-full px-3 py-1 text-xs font-medium", style)}>{status}</span>
                  </span>
                  <p dir="auto" className="mt-2 text-sm leading-relaxed text-muted-foreground">{o.description}</p>
                  {marker && (
                    <button type="button" aria-pressed={selected === i} aria-label={tr("Show on photo", "عرض على الصورة") + " · " + label}
                      className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary after:absolute after:inset-0 after:rounded-2xl"
                      onClick={() => showRegion(i)}>
                      <span className="size-3 rounded-full border border-black/20" style={{ backgroundColor: colors[i % colors.length] }} />
                      {tr("Show on photo", "عرض على الصورة")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {a.colorAnalysis && <div ref={colorsPanel} className="scroll-mt-28" tabIndex={-1}><CompleteColors item={a.colorAnalysis} image={image}/></div>}
      {a.suggestions?.length > 0 && (
        <div className="mt-7">
          <p className="eyebrow">{tr("Gentle suggestions", "نصائح للعناية ببشرتك")}</p>
          <ul className="mt-3 space-y-2">
            {a.suggestions.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--rose)]" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-7 grid gap-3 md:grid-cols-2">
        <p className="rounded-2xl bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
          <strong className="block text-primary">{tr("Limits of this reading", "حدود التحليل")}</strong>
          {a.limitations}
        </p>
        <p className="rounded-2xl bg-[#f7f2e8] p-4 text-xs leading-relaxed text-muted-foreground dark:bg-muted">
          <strong className="block text-primary">
            {tr("When to see a professional", "متى تستشيرين مختصًا؟")}
          </strong>
          {a.seekProfessional}
        </p>
      </div>
    </article>
  );
}
export default function Skin() {
  const [mode, setMode] = useState("skin");
  const colors = mode === "color";
  const complete = mode === "complete";
  const [reviewOpen, setReviewOpen] = useState(false);
  const { tr, lang } = useI18n();
  const { isSignedIn, user } = useUser();
  const qc = useQueryClient();
  const { toast } = useToast();
  const summary = useGetBeautySummary();
  const history = useListSkinAnalyses({
    query: { enabled: !!isSignedIn, queryKey: getListSkinAnalysesQueryKey() },
  });
  const saveProfile = useSaveBeautyProfile();
  const analyze = useAnalyzeSkin({ request: { responseType: "json" } });
  const del = useDeleteSkinAnalysis();
  const [draft, setDraft] = useState(() => readSkinDraft(user?.id));
  const [p, setP] = useState(() => draft ? normalizeProfile(draft.profile) : EMPTY);
  const [step, setStep] = useState(draft ? (isSignedIn ? 5 : 6) : 0);
  const [photo, setPhoto] = useState(null);
  const [check,setCheck]=useState(null);
  useEffect(()=>{
    if(!complete || !photo) return;
    let active=true;
    measureColors(photo).then(reading=>{
      if(active)setCheck({photo,data:colorRecord(reading)});
    }).catch(error=>{
      if(active)setCheck({photo,error});
    });
    return ()=>{active=false};
  },[complete,photo]);
  const checked=complete && check?.photo===photo ? check : null;
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState(null);
  const reportRef=useRef(null);
  useEffect(()=>{
    if(result?.colorAnalysis) reportRef.current?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  },[result]);
  const [savedAnalysis, setSavedAnalysis] = useState(null);
  const savedPhoto = useQuery({
    queryKey: ["skin-analysis-photo", user?.id, savedAnalysis?.id],
    queryFn: ({ signal }) => customFetch(`/api/beauty/analyses/${savedAnalysis?.id}/photo`, { signal }),
    enabled: !!isSignedIn && savedAnalysis !== null,
    gcTime: 0,
  });
  const [err, setErr] = useState("");
  const [retake, setRetake] = useState(false);
  const inited = useRef(!!draft);
  useEffect(() => {
    if (!inited.current && summary.data?.profile) {
      inited.current = true;
      const saved = normalizeProfile(summary.data.profile);
      setP(saved);
      if (
        [saved.skinFeel, saved.sensitivity, saved.currentCare, saved.lifestyle].every((v) => v.trim()) &&
        saved.concerns.length > 0
      ) {
        setStep(6);
      }
    }
  }, [summary.data]);
  const set = (k, v) => setP((o) => ({ ...o, [k]: v }));
  const feels = [
    tr("Tight or dry", "مشدودة أو جافة"),
    tr("Comfortable", "مريحة"),
    tr("Shiny in the T-zone", "لامعة في منطقة T"),
    tr("Shiny all over", "لامعة بالكامل"),
    tr("Changes often", "تتغير كثيرًا"),
  ];
  const concernsList = [
    tr("Breakouts", "حبوب"),
    tr("Dark spots", "بقع داكنة"),
    tr("Dullness", "بهتان"),
    tr("Fine lines", "خطوط رفيعة"),
    tr("Redness", "احمرار"),
    tr("Visible pores", "مسام ظاهرة"),
    tr("Dryness", "جفاف"),
    tr("Uneven texture", "ملمس غير متساوٍ"),
    tr("Dark circles", "هالات داكنة"),
  ];
  const sensList = [
    tr("Rarely reacts", "نادرًا ما تتحسس"),
    tr("Sometimes stings", "أشعر بوخز أحيانًا"),
    tr("Reacts easily", "تتحسس بسهولة"),
    tr("Not sure", "لست متأكدة"),
  ];
  const safetyList = [
    ["none", tr("None of these", "لا ينطبق عليّ أيّ منها")],
    ["pregnant", tr("Pregnant", "حامل")],
    ["breastfeeding", tr("Breastfeeding", "مرضعة")],
    ["prescription", tr("Using prescription skincare", "أستخدم علاجًا جلديًا موصوفًا")],
    ["unsure", tr("Unsure / prefer to check", "غير متأكدة")],
  ];
  const budgetOk = validBudget(p.budget);
  const questions = [
    {
      q: tr("How does your skin feel a few hours after cleansing?", "كيف تبدو بشرتك بعد بضع ساعات من غسلها؟"),
      valid: !!p.skinFeel,
    },
    { q: tr("What would you like to focus on?", "ما الذي تودّين التركيز عليه؟"), valid: p.concerns.length > 0 },
    {
      q: tr("How does your skin react to new products?", "كيف تتفاعل بشرتك مع المنتجات الجديدة؟"),
      valid: !!p.sensitivity,
    },
    {
      q: tr("What does your routine look like today?", "كيف تعتنين ببشرتك حاليًا؟"),
      valid: p.currentCare.trim().length > 1,
    },
    {
      q: tr("Tell us a little about your days.", "كيف تقضين يومك عادةً؟"),
      valid: p.lifestyle.trim().length > 1,
    },
    {
      q: tr("A few optional details, and one safety question.", "تفاصيل اختيارية وسؤال عن سلامتك"),
      valid: budgetOk && safetyList.some(([key]) => p.safety === key),
    },
  ];
  const finishProfile = () => {
    const invalidStep = questions.findIndex(question => !question.valid);
    if (invalidStep !== -1) return setStep(invalidStep);
    const body = { ...p, budget: p.budget.trim(), country: p.country.trim(), language: lang };
    setErr("");
    if (!isSignedIn) {
      if (!storeSkinDraft(body)) {
        setErr(tr("Enable browser storage to keep your answers through sign-in.", "فعّلي التخزين في المتصفح للاحتفاظ بإجاباتك أثناء تسجيل الدخول."));
        return;
      }
      setStep(6);
      return;
    }
    saveProfile.mutate(
      { data: body },
      {
        onSuccess: (saved) => {
          clearSkinDraft();
          setDraft(null);
          setP(normalizeProfile({ ...body, ...saved }));
          invalidateBeauty(qc, ["summary", "routine"]);
          toast({ title: tr("Profile saved", "تم حفظ الملف") });
          setStep(6);
        },
        onError: (e) => setErr(apiErrorMessage(e, tr)),
      },
    );
  };
  const resumed = useRef(false);
  const guestPrompt = useRef(null);
  useEffect(() => {
    if (!isSignedIn && step === 6) guestPrompt.current?.focus();
  }, [step, isSignedIn]);
  useEffect(() => {
    if (!draft || !isSignedIn || resumed.current) return;
    if (draft.owner == null && !storeSkinDraft(draft.profile, user.id)) clearSkinDraft();
    if (!summary.data || summary.isFetching) return;
    resumed.current = true;
    if (!summary.data.profile && draft.owner == null && step === 5) finishProfile();
  }, [draft, isSignedIn, user?.id, summary.data, summary.isFetching, step]);
  const incompleteResponse = tr(
    "The analysis service returned an incomplete response. Check your history before retrying.",
    "ردّ خدمة التحليل غير مكتمل. راجعي سجلّ التحليلات قبل المحاولة مجددًا.",
  );
  const runAnalysis = () => {
    if (!photo || !consent || (complete && !checked?.data)) return;
    setErr("");
    setRetake(false);
    setResult(null);
    analyze.mutate(
      { data: { image: photo, consent: true, profile: { ...p, language: lang }, ...(complete ? {colorAnalysis:checked.data} : {}) } },
      {
        onSuccess: (a) => {
          if (typeof a?.usable !== "boolean") {
            setErr(incompleteResponse);
            invalidateBeauty(qc, ["summary", "analyses"]);
            return;
          }
          setResult({ ...a, image: photo });
          if (a.usable && !complete) setReviewOpen(true);
          if (!a.usable) setRetake(true);
          setPhoto(null);
          setCheck(null);
          setConsent(false);
          invalidateBeauty(qc, ["summary", "analyses", "routine"]);
        },
        onError: (e) => {
          setRetake(isRetake(e));
          setErr(e?.name === "ResponseParseError" ? incompleteResponse : apiErrorMessage(e, tr));
          invalidateBeauty(qc, ["summary"]);
        },
      },
    );
  };
  return (
    <Container className="analysis-page">
      <LoadingProgress
        pending={analyze.isPending}
        success={analyze.isSuccess && !!analyze.data?.usable}
        ar={lang === "ar"}
        label={tr("Analyzing your skin…", "جارٍ تحليل بشرتك…")}
        photo={analyze.variables?.data.image}
        fullFrame
      />
      <PageHeader
        title={complete ? tr("Complete","التحليل") : colors ? tr("Discover", "اكتشفي") : tr("Let's get to know", "تعرّفي على")}
        em={complete ? tr("analysis","الشامل") : colors ? tr("your colors.", "ألوانك.") : tr("your skin.", "بشرتك.")}
      >
        {!colors && isSignedIn && <UsageMeter className="w-full sm:min-w-[280px]" />}
      </PageHeader>
      <div className="analysis-choices" role="group" aria-label={tr("Choose an analysis","اختاري التحليل")}>
        {[
          ["skin",tr("Skin analysis","تحليل البشرة"),tr("Skin type & concerns","نوع البشرة ومشاكلها"),"bare"],
          ["color",tr("Color analysis","تحليل الألوان"),tr("Palette & makeup","الألوان والمكياج"),"rose"],
          ["complete",tr("Complete analysis","التحليل الشامل"),tr("Both in one report","البشرة والألوان في تقرير واحد"),"scan"]
        ].map(([id,label,description,scene])=>(
          <button key={id} type="button" aria-label={label} aria-pressed={mode===id} disabled={analyze.isPending}
            onClick={()=>{if(mode!==id){setMode(id);setConsent(false);setErr("");setRetake(false);}}}>
            <img src={import.meta.env.BASE_URL+"images/editorial/"+scene+".jpg"} alt=""/>
            <span><strong>{label}</strong><small>{description}</small></span>
            <i aria-hidden="true">{mode===id&&<Check size={14}/>}</i>
          </button>
        ))}
      </div>
      {complete&&<p className="mb-6 text-sm">{tr("One photo, one AI action. Your skin report, 40 colors and makeup suggestions are saved together with your photo.","صورة واحدة وعملية ذكاء اصطناعي واحدة. يُحفظ تقرير البشرة و٤٠ لونًا واقتراحات المكياج مع صورتك في حسابك.")}</p>}

      {colors ? <ColorStudio /> : (
      <div className="grid gap-10 lg:grid-cols-[1.25fr_.75fr]">
        <div>
          {step < 6 ? (
            <section className="analysis-question rounded-[1.8rem] border border-primary/25 bg-card p-6 md:p-10 [&_textarea]:border-primary/60 [&_input]:border-primary/60">
              <div className="flex items-center gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={questions.length} aria-valuenow={step+1} aria-label={tr("Profile progress","تقدّم الملف")}>
                {questions.map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors duration-500",
                      i <= step ? "bg-[var(--champagne)]" : "bg-[#e6d9bf] dark:bg-[#74634a]",
                    )}
                  />
                ))}
              </div>
              <p className="mt-6 text-xs font-semibold tracking-[.2em] text-[var(--rose)]" aria-live="polite">
                {tr(`Step ${step+1} of ${questions.length}`,`الخطوة ${(step+1).toLocaleString("ar-EG")} من ${questions.length.toLocaleString("ar-EG")}`)}
                {" · "}{[tr("Skin feel","ملمس البشرة"),tr("Concerns","اهتماماتك"),tr("Sensitivity","الحساسية"),tr("Current care","العناية الحالية"),tr("Lifestyle","أسلوب الحياة"),tr("Final details","التفاصيل الأخيرة")][step]}
              </p>
              <h2
                key={step}
                className="font-display rise mt-2 text-3xl leading-tight text-primary md:text-4xl"
              >
                {questions[step].q}{step < 5 && <RequiredMark />}
              </h2>

              {draft && isSignedIn && step === 5 && !saveProfile.isPending && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {tr("Your answers are ready. Review them before saving to your account.", "إجاباتك جاهزة. راجعيها قبل حفظها في حسابك.")}
                </p>
              )}
              {step === 3 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {tr(
                    "List what you already use, or write No routine yet. Your answers are saved at the end.",
                    "اذكري المنتجات التي تستخدمينها حاليًا، أو اكتبي «لا أتّبع روتينًا». تُحفظ إجاباتك في الخطوة الأخيرة.",
                  )}
                </p>
              )}
              <div key={`b${step}`} className="rise mt-8">
                {step === 0 && (
                  <div className="flex flex-wrap gap-2">
                    {feels.map((f, i) => (
                      <Chip
                        key={f}
                        testId={`chip-feel-${i}`}
                        active={p.skinFeel === f}
                        onClick={() => set("skinFeel", f)}
                      >
                        {f}
                      </Chip>
                    ))}
                  </div>
                )}
                {step === 1 && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {concernsList.map((c, i) => (
                        <Chip
                          key={c}
                          testId={`chip-concern-${i}`}
                          active={p.concerns.includes(c)}
                          onClick={() =>
                            set(
                              "concerns",
                              p.concerns.includes(c)
                                ? p.concerns.filter((x) => x !== c)
                                : [...p.concerns, c].slice(0, 10),
                            )
                          }
                        >
                          {c}
                        </Chip>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {tr("Choose any that apply.", "اختاري ما ينطبق.")}
                    </p>
                  </>
                )}
                {step === 2 && (
                  <div className="flex flex-wrap gap-2">
                    {sensList.map((c, i) => (
                      <Chip
                        key={c}
                        testId={`chip-sens-${i}`}
                        active={p.sensitivity === c || (i === 1 && p.sensitivity === "تلسع أحيانًا")}
                        onClick={() => set("sensitivity", c)}
                      >
                        {c}
                      </Chip>
                    ))}
                  </div>
                )}
                {step === 3 && (
                  <Textarea
                    data-testid="input-current-care"
                    required minLength={2} aria-label={questions[step].q}
                    maxLength={1000}
                    rows={4}
                    value={p.currentCare}
                    onChange={(e) => set("currentCare", e.target.value)}
                    placeholder={tr(
                      "For example: cleanser in the morning, moisturizer at night, sunscreen sometimes.",
                      "مثال: منظف صباحًا، مرطب ليلًا، واقي شمس أحيانًا.",
                    )}
                    className="rounded-2xl"
                  />
                )}
                {step === 4 && (
                  <Textarea
                    data-testid="input-lifestyle"
                    required minLength={2} aria-label={questions[step].q}
                    maxLength={1000}
                    rows={4}
                    value={p.lifestyle}
                    onChange={(e) => set("lifestyle", e.target.value)}
                    placeholder={tr(
                      "Climate, sleep, time outdoors, how much time you want to spend.",
                      "المناخ، النوم، الوقت في الخارج، والوقت الذي تودين قضاءه.",
                    )}
                    className="rounded-2xl"
                  />
                )}
                {step === 5 && (
                  <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm text-primary">
                        {tr(
                          "Total routine budget (JOD, optional)",
                          "ميزانية الروتين كاملًا بالدينار الأردني (اختياري)",
                        )}
                        <Input
                          data-testid="input-budget"
                          aria-invalid={!budgetOk}
                          aria-describedby={!budgetOk ? "budget-error" : undefined}
                          inputMode="decimal"
                          maxLength={100}
                          value={p.budget}
                          onChange={(e) => set("budget", e.target.value)}
                          placeholder={tr("e.g. 30", "مثال ٣٠")}
                          className="mt-1.5 rounded-xl"
                        />
                        {!budgetOk && <span id="budget-error" role="alert" className="block text-xs text-destructive">{tr("Enter up to 6 digits and 3 decimal places, e.g. 30.500.", "أدخلي حتى ٦ أرقام و٣ منازل عشرية، مثل ٣٠٫٥٠٠.")}</span>}
                      </label>
                      <label className="text-sm text-primary">
                        {tr("Country (optional)", "الدولة (اختياري)")}
                        <Input
                          data-testid="input-country"
                          maxLength={100}
                          value={p.country}
                          onChange={(e) => set("country", e.target.value)}
                          placeholder={tr("Helps with what is easy to find", "تساعد في معرفة المتوفر")}
                          className="mt-1.5 rounded-xl"
                        />
                      </label>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-primary">
                        {tr("Does any of this apply to you right now?", "هل ينطبق عليكِ أي مما يلي حاليًا؟")}<RequiredMark />
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {safetyList.map(([v, l]) => (
                          <Chip
                            key={v}
                            testId={`chip-safety-${v}`}
                            active={p.safety === v}
                            onClick={() => set("safety", v)}
                          >
                            {l}
                          </Chip>
                        ))}
                      </div>
                      {p.safety && p.safety !== "none" && (
                        <p className="mt-3 flex gap-2 rounded-2xl bg-[#fbf5ec] p-3 text-xs text-muted-foreground dark:bg-muted">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--champagne)]" />
                          {tr(
                            "We'll keep suggestions conservative and flag ingredients to check with your doctor or pharmacist.",
                            "سنبقي الاقتراحات حذرة ونشير إلى المكونات التي يجب مراجعتها مع طبيبك أو الصيدلي.",
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {(step === 3 || step === 4) && !questions[step].valid && (
                <p className="mt-2 text-xs text-muted-foreground">{tr("Enter at least two characters.", "أدخلي حرفين على الأقل.")}</p>
              )}
              {err && (
                <div className="mt-6">
                  <ErrorCard message={err} />
                </div>
              )}

              <div className="mt-8 flex items-center justify-between">
                <Button
                  variant="ghost"
                  className={cn("rounded-full",step===0&&"invisible")}
                  disabled={step === 0}
                  onClick={() => setStep((s) => s - 1)}
                  data-testid="button-prev"
                >
                  <ArrowLeft className="rtl:-scale-x-100" /> {tr("Back", "رجوع")}
                </Button>
                {step < 5 ? (
                  <Button
                    className="rounded-full px-6 disabled:bg-[#ece6d9] disabled:text-[#60492b] disabled:opacity-100 dark:disabled:bg-[#514638] dark:disabled:text-[#f3e6c9]"
                    disabled={!questions[step].valid}
                    onClick={() => setStep((s) => s + 1)}
                    data-testid="button-next"
                  >
                    {tr("Continue", "متابعة")} <ArrowRight className="rtl:-scale-x-100" />
                  </Button>
                ) : (
                  <Button
                    className="rounded-full px-6"
                    onClick={finishProfile}
                    disabled={!questions[step].valid || saveProfile.isPending || (isSignedIn && !!draft && summary.isLoading)}
                    data-testid="button-save-profile"
                  >
                    {saveProfile.isPending
                      ? tr("Saving…", "جارٍ الحفظ…")
                      : isSignedIn
                        ? tr("Save my profile", "حفظ الملف")
                        : tr("Continue to sign in", "متابعة لتسجيل الدخول")}
                  </Button>
                )}
              </div>
            </section>
          ) : (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[#f7f2e8] px-5 py-4 dark:bg-card">
                <span className="flex items-center gap-2 text-sm text-primary">
                  <Check className="h-4 w-4 text-[var(--rose)]" />
                  {isSignedIn
                    ? tr("Your profile is saved.", "تم حفظ ملفك.")
                    : tr("Profile ready. Sign in to save it.", "الملف جاهز. سجّلي الدخول لحفظه.")}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full"
                    onClick={() => setStep(0)}
                    data-testid="button-edit-profile"
                  >
                    {tr("Edit answers", "تعديل الإجابات")}
                  </Button>
                  {isSignedIn && (
                    <Link
                      href="/routine"
                      className="inline-flex h-8 items-center rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground"
                    >
                      {tr("Build my routine", "إنشاء روتيني")}
                    </Link>
                  )}
                </div>
              </div>

              {!isSignedIn ? (
                <div ref={guestPrompt} tabIndex={-1} className="scroll-mt-24 outline-none">
                <SignInPrompt
                  title={tr("Sign in to continue", "سجّلي الدخول للمتابعة")}
                  body={tr(
                    "Your answers are kept in this tab for one hour. Sign in or create an account here to continue without starting over.",
                    "نحتفظ بإجاباتك في هذا التبويب لمدة ساعة. سجّلي الدخول أو أنشئي حسابًا هنا للمتابعة دون إعادة الإجابة.",
                  )}
                />
                </div>
              ) : (
                <div className="rounded-[1.8rem] border bg-card p-6 md:p-9">
                  <p className="eyebrow">{complete?tr("One photo for the full report","صورة واحدة للتقرير الشامل"):tr("Optional photo reading", "تحليل الصورة (اختياري)")}</p>
                  <h2 className="font-display mt-2 text-3xl text-primary">
                    {tr("A closer, honest look.", "أضيفي صورة واضحة لوجهك")}
                  </h2>
                  <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                    {tr(
                      "Bare face, soft daylight, facing the camera. The image is compressed on your device, sent to the configured AI provider for analysis, and saved with successful readings in your history.",
                      "واجهي الكاميرا في ضوء نهار غير مباشر ومن دون مكياج. نضغط الصورة على جهازك ونرسلها إلى مزوّد الذكاء الاصطناعي لتحليلها. عند نجاح التحليل، نحفظ الصورة مع التقرير في حسابك.",
                    )}
                  </p>
                  <div className="mt-6 space-y-5">
                    <PhotoInput
                      value={photo}
                      onChange={(value) => { setCheck(null);setConsent(false);setPhoto(value); setRetake(false); setErr(""); setResult(null); }}
                      label={tr("Your photo", "صورتك")}
                      required
                      testId="skin-photo" scan fullFrame
                    />
                    {complete&&photo&&(!checked?<p role="status">{tr("Checking lighting and facial details…","جارٍ فحص الإضاءة ووضوح الوجه…")}</p>:checked.error?
                      <div role="alert"><p>{colorError(checked.error,tr)}</p><Button variant="outline" onClick={()=>{setPhoto(null);setCheck(null);setConsent(false)}}>{tr("Retake photo","إعادة التصوير")}</Button></div>:
                      <p role="status">{tr("Photo ready for the complete report.","الصورة جاهزة للتحليل الشامل.")}</p>)}
                    <AiConsent checked={consent} onChange={setConsent} testId="skin" savesPhoto />
                    {err && <ErrorCard message={err} />}
                    {retake && (
                      <p className="text-sm text-primary">
                        {tr(
                          "Choose a new photo above and try again. Nothing was counted.",
                          "اختاري صورة جديدة وحاولي مجددًا. لم يُحتسب شيء.",
                        )}
                      </p>
                    )}
                    <Button
                      className="h-12 rounded-full px-7"
                      disabled={
                        !photo || !consent || (complete&&!checked?.data) || analyze.isPending || (summary.data?.aiRemaining ?? 1) <= 0
                      }
                      onClick={runAnalysis}
                      data-testid="button-analyze"
                    >
                      <ScanLine />{" "}
                      {analyze.isPending
                        ? tr("Reading your photo…", "جارٍ قراءة صورتك…")
                        : complete?tr("Create full report","إنشاء التقرير الشامل"):tr("Read my skin", "تحليل بشرتي")}
                    </Button>
                    {summary.data && summary.data.aiRemaining <= 0 && (
                      <p className="text-sm text-muted-foreground">
                        {tr("No AI actions left this month.", "نفد رصيد التحليل لهذا الشهر.")}{" "}
                        <Link href="/plans" className="underline">
                          {tr("See plans", "عرض الخطط")}
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
              )}
              {result && Boolean(result.colorAnalysis)===complete && <div ref={reportRef} className="scroll-mt-28">
                {complete&&<p className="mb-3 text-sm" role="status">{tr("Full report and photo saved to your account.","تم حفظ التقرير الشامل والصورة في حسابك.")}</p>}
                <AnalysisView key={result.id} a={result} image={result.image} />
                {complete&&<Button variant="ghost" onClick={()=>setReviewOpen(true)}>{tr("Rate your experience","قيّمي تجربتك")}</Button>}
              </div>}
            </section>
          )}
        </div>

        <aside className="analysis-history">
          {isSignedIn&&<p className="eyebrow">{tr("Reading history", "سجل التحليلات")}</p>}
          <div className="mt-4 space-y-3">
            {!isSignedIn && (
              <div className="history-invite">
                <h3 className="font-display">{tr("Your saved reports","تقاريرك المحفوظة")}</h3>
                <p>{tr("Sign in to revisit your photos and results on any device.","سجّلي الدخول للرجوع لصورك ونتائجك من أي جهاز.")}</p>
                <Link href="/sign-in">{tr("Sign in","تسجيل الدخول")} <ArrowRight size={16} className="rtl:-scale-x-100"/></Link>
              </div>
            )}
            {isSignedIn && history.isLoading && [0, 1].map((i) => <Skel key={i} className="h-24" />)}
            {isSignedIn && history.error && (
              <ErrorCard
                message={apiErrorMessage(history.error, tr)}
                onRetry={() => void history.refetch()}
              />
            )}
            {isSignedIn && history.data?.filter(a=>!complete||a.colorAnalysis).length === 0 && (
              <EmptyState
                icon={<ScanLine className="h-5 w-5" />}
                title={tr("No readings yet", "لا توجد تحليلات محفوظة بعد")}
                body={complete?tr("Your complete reports and photos will appear here.","ستظهر تقاريرك الشاملة وصورك هنا."):tr(
                  "Photo readings are optional. Your answers already shape your routine.",
                  "تحليل الصورة اختياري. تكفي إجاباتك لإنشاء روتين العناية.",
                )}
              />
            )}
            {history.data?.filter(a=>!complete||a.colorAnalysis).map((a) => (
              <div
                key={a.id}
                className="group rounded-2xl border bg-card p-4"
                data-testid={`row-analysis-${a.id}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 cursor-pointer text-start hover:underline focus-visible:outline-primary"
                    aria-haspopup="dialog"
                    onClick={() => setSavedAnalysis(a)}
                    data-testid={`button-view-analysis-${a.id}`}
                  >
                    {a.colorAnalysis&&<span className="text-sm font-medium text-primary">{tr("Complete analysis","التحليل الشامل")}</span>}
                    <p className="text-xs text-muted-foreground">{formatDate(a.createdAt, lang)}</p>
                    <p className="font-display text-lg text-primary">
                      {a.usable !== false
                        ? skinHeading(a.skinType).title || tr("Skin type not specified", "نوع البشرة غير محدد")
                        : tr("Retake requested", "طُلبت إعادة التصوير")}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{a.summary}</p>
                  </button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button
                        type="button"
                        className="rounded-full p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        data-testid={`button-delete-analysis-${a.id}`}
                        aria-label={tr("Delete reading", "حذف التحليل")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-3xl">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="font-display text-2xl">
                          {tr("Delete this reading?", "هل تريدين حذف هذا التحليل؟")}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          {tr(
                            "This reading and its saved photo will be removed permanently. Your routine may need regenerating.",
                            "سيُحذف التقرير وصورته نهائيًا، وقد تحتاجين إلى إنشاء روتينك من جديد.",
                          )}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-full">{tr("Keep", "إبقاء")}</AlertDialogCancel>
                        <AlertDialogAction
                          className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          data-testid={`button-confirm-delete-analysis-${a.id}`}
                          onClick={() =>
                            del.mutate(
                              { id: a.id },
                              {
                                onSuccess: () => {
                                  if (result?.id === a.id) setResult(null);
                                  invalidateBeauty(qc, ["analyses", "summary", "routine"]);
                                  toast({ title: tr("Reading deleted", "تم حذف التحليل") });
                                },
                                onError: (e) =>
                                  toast({ title: apiErrorMessage(e, tr), variant: "destructive" }),
                              },
                            )
                          }
                        >
                          {tr("Delete", "حذف")}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        </aside>
        <Dialog
          open={savedAnalysis !== null}
          onOpenChange={(open) => {
            if (!open) setSavedAnalysis(null);
          }}
        >
          <DialogContent className={cn("max-h-[85dvh] overflow-y-auto rounded-3xl",savedAnalysis?.colorAnalysis&&"sm:max-w-4xl")}>
            <DialogHeader>
              <DialogTitle>{savedAnalysis?.colorAnalysis?tr("Saved complete analysis","التحليل الشامل المحفوظ"):tr("Saved skin analysis", "تحليل البشرة المحفوظ")}</DialogTitle>
              <DialogDescription>
                {savedAnalysis && formatDate(savedAnalysis.createdAt, lang)}
              </DialogDescription>
            </DialogHeader>
            {savedPhoto.isLoading && <Skel className="h-32" />}
            {savedPhoto.isError && (
              <ErrorCard
                message={apiErrorMessage(savedPhoto.error, tr)}
                onRetry={() => void savedPhoto.refetch()}
              />
            )}
            {savedPhoto.data?.image === null && (
              <p className="text-sm text-muted-foreground">
                {tr("This reading has no saved photo.", "لا توجد صورة محفوظة لهذا التحليل.")}
              </p>
            )}
            {savedAnalysis && <AnalysisView key={savedAnalysis.id} a={savedAnalysis} image={savedPhoto.data?.image} />}
          </DialogContent>
        </Dialog>
      </div>
      )}
      <ExperienceReview open={reviewOpen} onClose={() => setReviewOpen(false)} experience="Skin Analyses" />
    </Container>
  );
}
