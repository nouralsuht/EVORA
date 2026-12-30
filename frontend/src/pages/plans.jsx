import { LoadingProgress } from "@/components/loading-progress";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useUser } from "@/customer";
import { ArrowUpRight, Check, Sparkle } from "lucide-react";
import { customFetch, useGetBeautySummary } from "@workspace/api-client-react";
import { Container } from "@/components/shell";
import { PageHeader, UsageMeter } from "@/components/brand";
import { useI18n } from "@/utils/i18n";
const actionClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:opacity-60";
function trackCard(event) {
  if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  card.style.setProperty("--shine-x", x * 100 + "%");
  card.style.setProperty("--shine-y", y * 100 + "%");
  card.style.setProperty("--tilt-x", (0.5 - y) * 21 + "deg");
  card.style.setProperty("--tilt-y", (x - 0.5) * 18 + "deg");
  card.style.setProperty("--shadow-x", (0.5 - x) * 36 + "px");
  card.style.setProperty("--shadow-y", 20 + (0.5 - y) * 32 + "px");
  card.style.setProperty("--shadow-blur", 32 + Math.hypot(x - 0.5, y - 0.5) * 24 + "px");
  card.dataset.tracking = "true";
}

function resetCard(event) {
  delete event.currentTarget.dataset.tracking;
}

function PlanCard({ embedded, code, name, limit, description, current, features, children }) {
  const { tr } = useI18n();
  const premium = code === "premium";
  return (
    <article
      onPointerMove={embedded ? trackCard : undefined}
      onPointerLeave={embedded ? resetCard : undefined}
      onPointerCancel={embedded ? resetCard : undefined}
      data-testid={`card-plan-${code}`}
      className={`flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border bg-card ${premium ? "border-[var(--orchid)] shadow-lg shadow-primary/10" : ""}`}
    >
      <div
        className={`p-6 sm:p-8 ${premium ? "bg-primary text-primary-foreground" : "bg-secondary/50 text-primary"}`}
      >
        <div className="flex min-h-7 items-center justify-between gap-3">
          <h3 dir="auto" className="min-w-0 break-words font-display text-3xl">
            {name}
          </h3>
          {premium && <Sparkle aria-hidden="true" className="size-5 shrink-0 text-[var(--champagne)]" />}
        </div>
        {premium || code === "plus" ? (
          <div className="mt-4">
            <p className="flex items-baseline gap-2">
              <span className="font-display text-5xl tabular-nums">{premium ? 20 : 10}</span>
              <span className="text-lg">{tr("JOD / month", "دينار أردني شهريًا")}</span>
            </p>
          </div>
        ) : code === "free" && embedded ? (
          <div className="mt-4 flex items-baseline gap-2"><span className="font-display text-5xl">0</span>{tr("JOD / month", "دينار أردني شهريًا")}</div>
        ) : <p className="mt-2 text-sm opacity-85">{description}</p>}
        <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
          <span className={premium ? "text-lg font-semibold" : "font-display text-5xl tabular-nums"}>{limit}</span>
          <span className="text-sm opacity-85">{tr("AI actions / month", "عملية ذكاء اصطناعي شهريًا")}</span>
        </p>
      </div>
      <div className="flex flex-1 flex-col p-6 sm:p-8">
        <ul className="space-y-3 text-sm leading-relaxed">
          {features.map((feature) => (
            <li key={feature} className="flex gap-3">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--rose)]" />
              {feature}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-6">
          {current ? (
            <div className={`${actionClass} bg-secondary text-primary`}>
              <Check aria-hidden="true" className="size-4" />
              {tr("Your current plan", "خطتك الحالية")}
            </div>
          ) : (
            children
          )}
        </div>
      </div>
      {embedded && <span aria-hidden="true" className="plan-sweep" />}
    </article>
  );
}
export default function Plans() {
  return <Container><div className="final-invite plans-page"><Membership /></div></Container>;
}

export function Membership({ embedded = false }) {
  const { tr, lang } = useI18n();
  const { isSignedIn } = useUser();
  const { data, refetch } = useGetBeautySummary();
  const [busy, setBusy] = useState(false);
  const [paymentError, setPaymentError] = useState(false);
  const checkoutResult = !embedded && new URLSearchParams(window.location.search).get("checkout");
  const shouldConfirm =
    !!isSignedIn && data?.billingAvailable && data.plan !== "premium" && checkoutResult === "success";
  useEffect(() => {
    if (!shouldConfirm) return;
    const controller = new AbortController();
    void customFetch("/api/billing/stripe/confirm", { method: "POST", signal: controller.signal })
      .then(({ active }) => {
        if (active && !controller.signal.aborted) void refetch();
      })
      .catch(() => {});
    return () => controller.abort();
  }, [shouldConfirm, refetch]);
  const subscribe = async () => {
    setBusy(true);
    setPaymentError(false);
    try {
      const result = await customFetch("/api/billing/stripe/checkout", { method: "POST" });
      window.location.assign(result.url);
    } catch {
      setPaymentError(true);
      setBusy(false);
    }
  };
  const sharedFeatures = [
    tr(
      "Skin photo reading, label reading and AI routines",
      "تحليل صور البشرة وقراءة الملصقات وروتين العناية بالذكاء الاصطناعي",
    ),
    tr("Skin profile, product shelf and saved looks", "ملف البشرة ورف المنتجات والإطلالات المحفوظة"),
    tr("In-app reminders and calendar export", "تذكيرات داخل التطبيق وإمكانية إضافتها للتقويم"),
  ];
  const primaryAction = `${actionClass} bg-primary text-primary-foreground hover:bg-primary/90`;
  const current = (code) => !!isSignedIn && data?.plan === code;
  return (
    <>
      <LoadingProgress
        compact
        pending={busy}
        success={false}
        pace={3500}
        ar={lang === "ar"}
        label={tr("Opening checkout…", "جارٍ فتح صفحة الدفع…")}
      />
      {!embedded && <PageHeader
        title={tr("Find your", "اختاري")}
        em={tr("plan.", "خطتك.")}
      />}
      {isSignedIn && <UsageMeter showUpgrade={false} className="mb-6 max-w-md" />}
      {checkoutResult === "success" && (
        <p role="status" className="mb-6 rounded-xl border bg-secondary px-4 py-3 text-sm text-primary">
          {current("premium")
            ? tr("Premium is active.", "اشتراك بريميوم مفعّل.")
            : tr(
                "Waiting for Stripe confirmation. Refresh to check your plan.",
                "بانتظار تأكيد Stripe. حدّثي الصفحة للتحقق من خطتك.",
              )}
        </p>
      )}
      <div className="membership-grid grid items-stretch gap-5 lg:grid-cols-3">
        <PlanCard
          embedded
          code="free"
          name={tr("Free", "مجاني")}
          limit={data?.freeAiLimit ?? 5}
          description={tr("For your everyday beauty routine.", "لروتين العناية اليومي.")}
          current={current("free")}
          features={[
            ...sharedFeatures,
            tr("Private makeup studio on your device", "استوديو مكياج خاص على جهازك"),
          ]}
        >
          {!isSignedIn && (
            <Link href="/sign-up" className={`${actionClass} border text-primary hover:bg-secondary`}>
              {tr("Get started free", "ابدئي مجانًا")}
              <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            </Link>
          )}
        </PlanCard>
        <PlanCard
          embedded
          code="plus"
          name={tr("Plus", "بلس")}
          limit={15}
          current={current("plus")}
          features={[...sharedFeatures, tr("Private makeup studio on your device", "استوديو مكياج خاص على جهازك")]}
        >
          <p className="text-center text-sm">{tr("Activated by an administrator", "التفعيل عن طريق الإدارة")}</p>
          {!isSignedIn && (
            <Link href="/sign-up" className={actionClass + " mt-2 border text-primary"}>
              {tr("Create an account", "أنشئي حسابًا")} <ArrowUpRight size={16} />
            </Link>
          )}
        </PlanCard>
        <PlanCard
          code="premium"
          embedded
          name={tr("Premium", "بريميوم")}
          limit={data?.premiumAiLimit ?? 25}
          description={tr(
            "More AI actions for your beauty routine.",
            "عمليات ذكاء اصطناعي أكثر لروتين جمالك.",
          )}
          current={current("premium")}
          features={[
            ...sharedFeatures,
            tr("Private makeup studio on your device", "استوديو مكياج خاص على جهازك"),
          ]}
        >
          {data?.billingAvailable ? (
            <>
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={() => void subscribe()}
                  disabled={busy}
                  className={primaryAction}
                >
                  {busy
                    ? tr("Opening checkout…", "جاري فتح صفحة الدفع…")
                    : tr("Subscribe to Premium", "اشتركي في بريميوم")}
                  <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
                </button>
              ) : (
                <Link href="/sign-in" className={primaryAction}>
                  {tr("Sign in to subscribe", "سجّلي الدخول للاشتراك")}
                </Link>
              )}
            </>
          ) : (
            data && (
              <p className="text-sm text-muted-foreground">
                {tr("Activated by an administrator", "التفعيل عن طريق الأدمن")}
              </p>
            )
          )}
          {paymentError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {tr("Could not open Stripe Checkout.", "تعذّر فتح صفحة الدفع.")}
            </p>
          )}
        </PlanCard>
        {data?.customPlans?.map((plan) => (
          <PlanCard
            key={plan.code}
            code={plan.code}
            name={plan.name}
            limit={plan.monthlyLimit}
            description={tr("EVORA membership", "عضوية EVORA")}
            current={current(plan.code)}
            features={sharedFeatures}
          >
            <p className="text-sm text-muted-foreground">
              {tr("Activated by an administrator", "التفعيل عن طريق الأدمن")}
            </p>
          </PlanCard>
        ))}
      </div>
    </>
  );
}
