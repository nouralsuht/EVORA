import { useTheme } from "next-themes";
import { Link, useLocation } from "wouter";
import { useUser } from "@/customer";
import { LockKeyhole, Sparkle } from "lucide-react";
import { useGetBeautySummary } from "@workspace/api-client-react";
import { useI18n, formatDate } from "@/utils/i18n";
import { cn } from "@/utils/utils";
export function Logo({ className }) {
  const { resolvedTheme } = useTheme();
  const file = resolvedTheme === "dark" ? "evora-ivory.svg" : "evora-charcoal.png";
  return (
    <img
      src={import.meta.env.BASE_URL + file}
      width={2172}
      height={724}
      alt="EVORA"
      className={cn("evora-logo block h-auto w-28 sm:w-32", className)}
    />
  );
}
export function PageHeader({ eyebrow, title, em, children }) {
  return (
    <header className="rise mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow flex items-center gap-2">
          <Sparkle className="h-3 w-3" /> {eyebrow}
        </p>}
        <h1 className="font-display mt-3 text-4xl leading-[1.05] text-primary md:text-[3.4rem]">
          {title} {em && <em className="display-em">{em}</em>}
        </h1>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}
export function SignInPrompt({ title, body, compact }) {
  const { tr } = useI18n();
  const [page] = useLocation();
  const scene = !compact && ({"/dashboard":"natural","/routine":"morning","/products":"shelf","/settings":"evening"})[page];
  return (
    <div
      data-testid="prompt-sign-in"
      className={cn(
        "relative overflow-hidden rounded-[1.6rem] border border-[#ebd6aa] dark:border-border bg-gradient-to-br from-[#f7f2e8] to-[#fcfaf8] dark:from-card dark:to-card",
        compact ? "p-5" : "p-8 md:p-10",
        scene && "account-invite",
      )}
    >
      {scene ? <img src={import.meta.env.BASE_URL+"images/editorial/"+scene+".jpg"} alt="" /> : <Sparkle className="twinkle absolute end-6 top-6 h-5 w-5 text-[var(--champagne)]" />}
      <LockKeyhole className="h-5 w-5 text-[var(--rose)]" />
      <h3 className="font-display mt-3 text-2xl text-primary">
        {title ?? (page==="/products" ? tr("Build your shelf","نظّمي منتجاتك") : page==="/routine" ? tr("Your daily plan","خطتك اليومية") : tr("Your personal space","مساحتك الخاصة"))}
      </h3>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
        {body ??
          tr(
            "Sign in to save your profile, shelf, routines and looks. You can keep browsing and use the local makeup studio without an account.",
            "سجّلي الدخول لحفظ ملف بشرتك ومنتجاتك وروتينك وإطلالاتك. يمكنكِ تجربة المكياج دون حساب.",
          )}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/sign-in"
          data-testid="link-prompt-sign-in"
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:bg-[var(--orchid)]"
        >
          {tr("Sign in", "تسجيل الدخول")}
        </Link>
        <Link
          href="/sign-up"
          data-testid="link-prompt-sign-up"
          className="inline-flex h-10 items-center rounded-full border border-primary/25 px-5 text-sm font-medium text-primary transition hover:bg-secondary"
        >
          {tr("Create an account", "إنشاء حساب")}
        </Link>
      </div>
    </div>
  );
}
export function UsageMeter({ className, showUpgrade = true }) {
  const { tr, lang } = useI18n();
  const { isSignedIn } = useUser();
  const { data } = useGetBeautySummary();
  if (!isSignedIn || !data) return null;
  const exhausted = data.aiRemaining === 0 && data.plan === "free";
  const pct = data.aiLimit ? (data.aiUsed / data.aiLimit) * 100 : 0;
  return (
    <div data-testid="meter-ai-usage" className={cn("rounded-2xl border bg-card px-4 py-3", className)}>
      <div className="flex items-baseline justify-between gap-4 text-xs">
        <span className="font-medium text-primary">
          {tr("AI actions this month", "رصيد الذكاء الاصطناعي لهذا الشهر")}
        </span>
        <span className="tabular-nums text-muted-foreground" data-testid="text-ai-remaining">
          {lang === "ar" ? `المتبقي ${data.aiRemaining?.toLocaleString("ar-EG")} من ${data.aiLimit?.toLocaleString("ar-EG")}` : `${data.aiRemaining} / ${data.aiLimit} left`}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full origin-left rounded-full bg-gradient-to-r from-[var(--orchid)] to-[var(--champagne)] transition-transform duration-700 rtl:origin-right"
          style={{ transform: `scaleX(${Math.min(1, pct / 100)})` }}
        />
      </div>
      {exhausted && showUpgrade && (
        <div role="status" className="mt-3 border-t border-primary/15 pt-3">
          <p className="text-sm font-semibold text-primary">
            {tr("You’ve used all your free AI actions this month.", "استخدمتِ كامل رصيدك المجاني لهذا الشهر.")}
          </p>
          <Link
            href="/plans"
            data-testid="link-upgrade-ai"
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Sparkle aria-hidden="true" className="size-4" />
            {tr("Upgrade for more AI actions", "زيادة الرصيد")}
          </Link>
        </div>
      )}
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {tr("Resets", "يتجدّد الرصيد في")} {formatDate(data.resetAt, lang)} · {tr("Failed AI attempts are refunded.", "لا تُحتسب المحاولات غير الناجحة.")}
      </p>
    </div>
  );
}
export function Skel({ className }) {
  return <div className={cn("animate-pulse rounded-2xl bg-[#eee6d6] dark:bg-muted", className)} />;
}
export function EmptyState({ icon, title, body, action }) {
  return (
    <div className="flex flex-col items-center rounded-[1.6rem] border border-dashed border-input bg-card/60 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-secondary text-[var(--rose)]">
        {icon}
      </div>
      <h3 className="font-display mt-4 text-2xl text-primary">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
export function ErrorCard({ message, onRetry }) {
  const { tr } = useI18n();
  return (
    <div
      role="alert"
      className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive"
    >
      <p>{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          data-testid="button-retry"
          className="mt-3 font-medium underline underline-offset-4"
        >
          {tr("Try again", "حاولي مرة أخرى")}
        </button>
      )}
    </div>
  );
}
