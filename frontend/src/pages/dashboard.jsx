import { useEffect, useState } from "react";
import { Link, Redirect } from "wouter";
import { readSkinDraft } from "@/utils/skin-draft";
import { skinHeading } from "@/utils/skin-heading";
import { useUser } from "@/customer";
import { ArrowUpRight, Sun, Moon, Package, Palette, ScanFace } from "lucide-react";
import { useGetBeautySummary } from "@workspace/api-client-react";
import { Container } from "@/components/shell";
import { SignInPrompt, Skel, UsageMeter, ErrorCard } from "@/components/brand";
import { CatalogRecommendations } from "@/components/catalog-recommendations";
import { useI18n, formatDate } from "@/utils/i18n";
import { apiErrorMessage } from "@/utils/api-helpers";
export default function Dashboard() {
  const { tr, lang } = useI18n();
  const { user, isSignedIn } = useUser();
  const { data, isLoading, error, refetch } = useGetBeautySummary();
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    let timer;
    function syncGreeting() {
      clearTimeout(timer);
      const now = new Date();
      const current = now.getHours();
      setHour(current);
      const next = new Date(now);
      next.setHours(current < 12 ? 12 : current < 18 ? 18 : 24, 0, 0, 0);
      timer = setTimeout(syncGreeting, next - now);
    }
    syncGreeting();
    document.addEventListener("visibilitychange", syncGreeting);
    window.addEventListener("focus", syncGreeting);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", syncGreeting);
      window.removeEventListener("focus", syncGreeting);
    };
  }, []);
  const draft = isSignedIn && readSkinDraft(user.id);
  if (draft && draft.owner == null) return <Redirect to="/skin" replace />;
  const greet =
    hour < 12
      ? tr("Good morning", "صباح الخير")
      : hour < 18
        ? tr("Good afternoon", "مساء الخير")
        : tr("Good evening", "مساء الخير");
  const steps = data
    ? [
        {
          done: !!data.profile,
          label: tr("Answer your five skin questions", "أجيبي عن أسئلة البشرة الخمسة"),
          href: "/skin",
        },
        {
          done: data.productsCount > 0,
          label: tr("Add products you already own", "أضيفي المنتجات التي تملكينها"),
          href: "/products",
        },
        { done: !!data.routine, label: tr("Generate your routine", "أنشئي روتينك"), href: "/routine" },
        { done: data.looksCount > 0, label: tr("Save a makeup look", "احفظي إطلالة مكياج"), href: "/studio" },
      ].filter(step => !step.done && (data.routine || step.href !== (data.profile ? "/routine" : "/skin")))
    : [];
  return (
    <Container className="overview-page">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-4xl sm:text-5xl break-words rtl:text-2xl rtl:sm:text-3xl">
          {greet}{user?.firstName && <>{tr(", ", "، ")}<em className="text-[var(--rose)]">{user.firstName}</em></>}.
        </h1>
        {isSignedIn && data && (
          <details className="relative">
            <summary className="cursor-pointer text-sm font-medium">
              {tr("AI actions left", "رصيد الذكاء الاصطناعي المتبقي")} · <bdi dir="ltr">{data.aiRemaining} / {data.aiLimit}</bdi>
            </summary>
            <UsageMeter className="mt-2 max-w-xs" />
          </details>
        )}
      </header>

      {!isSignedIn && <SignInPrompt />}
      {isSignedIn && isLoading && (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <Skel key={i} className="h-36" />
          ))}
        </div>
      )}
      {isSignedIn && error && (
        <ErrorCard message={apiErrorMessage(error, tr)} onRetry={() => void refetch()} />
      )}

      {isSignedIn && data && (
        <div className="space-y-6">
          <section className="overview-routine rounded-[1.6rem] border bg-gradient-to-br from-[#c79339]/10 to-transparent p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <p className="text-lg font-semibold">{tr("Today's routine", "روتين اليوم")}</p>
                <Link href={data.profile || data.routine ? "/routine" : "/skin"} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                  {data.routine ? tr("Open routine", "عرض الروتين") : data.profile ? tr("Create routine", "إنشاء روتين") : tr("Start skin profile", "إنشاء ملف البشرة")} <ArrowUpRight className="size-4 rtl:-scale-x-100"/>
                </Link>
              </div>
              {data.routine ? (
                <div className="mt-5 grid gap-5 border-t pt-5 sm:grid-cols-2">
                  {[
                    ["morning", tr("Morning", "الصباح")],
                    ["evening", tr("Evening", "المساء")],
                  ].map(([k, l]) => (
                    <div key={k}>
                      <h3 className="flex items-center gap-2 text-base font-medium">{k === "morning" ? <Sun className="size-4 text-[var(--rose)]"/> : <Moon className="size-4 text-[var(--rose)]"/>}{l}</h3>
                      <ol className="mt-3 space-y-2 text-sm">
                        {data.routine[k].slice(0, 4).map((s) => (
                          <li key={s.order} className="flex gap-3">
                            <span className="text-[var(--rose)]">{String(s.order).padStart(2, "0")}</span>
                            <span>{s.title}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {tr(
                    "No routine yet. Complete your profile, then generate one from your shelf.",
                    "لا يوجد روتين بعد. أكملي ملفك ثم أنشئي روتينًا من رفّك.",
                  )}
                </p>
              )}
          </section>

          <section
            aria-label={tr("Beauty tools", "أدوات العناية والجمال")}
            className="grid gap-4 sm:grid-cols-3"
          >
            {[
              {
                href: "/skin",
                Icon: ScanFace,
                title: tr("Skin analysis", "تحليل البشرة"),
                count: data.analysesCount,
                label: tr("Saved readings", "التحاليل المحفوظة"),
              },
              {
                href: "/products",
                Icon: Package,
                title: tr("My shelf", "منتجاتي"),
                count: data.productsCount,
                label: tr("Saved products", "المنتجات المحفوظة"),
              },
              {
                href: "/studio",
                Icon: Palette,
                title: tr("Makeup studio", "استوديو المكياج"),
                count: data.looksCount,
                label: tr("Saved looks", "الإطلالات المحفوظة"),
              },
            ].map((tool, i) => (
              <Link
                key={tool.href}
                href={tool.href}
                data-testid={`card-stat-${i}`}
                className="group rounded-[1.5rem] border bg-card transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                <div className="flex items-center gap-3 p-4">
                  <tool.Icon className="size-5 shrink-0 text-[var(--rose)]" aria-hidden="true" />
                  <div className="flex-1">
                    <h2 className="text-base font-semibold text-primary">{tool.title}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {tool.label} · {tool.count}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-primary rtl:-scale-x-100"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </section>


          {steps.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-medium">{tr("Next steps", "خطواتك التالية")}</span>
              {steps.map(step => (
                <Link key={step.href} href={step.href} className="inline-flex items-center gap-1 hover:underline">
                  {step.label}<ArrowUpRight className="size-4 rtl:-scale-x-100"/>
                </Link>
              ))}
            </div>
          )}
          {data.routine && <CatalogRecommendations routineId={data.routine.id} compact />}

          <section className="rounded-[1.6rem] border bg-card p-7">
            <div className="flex items-center justify-between">
              <p className="eyebrow">{tr("Latest skin reading", "آخر تحليل للبشرة")}</p>
              <Link href="/skin" className="text-sm text-primary underline-offset-4 hover:underline">
                {tr("View history", "السجل")}
              </Link>
            </div>
            {data.latestAnalysis ? (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">
                  {formatDate(data.latestAnalysis.createdAt, lang)} · {skinHeading(data.latestAnalysis.skinType).title || tr("Skin type not specified", "نوع البشرة غير محدد")}
                </p>
                <p className="mt-2 max-w-prose text-base leading-relaxed text-primary">
                  {data.latestAnalysis.summary}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                {tr(
                  "You haven't added a photo reading. It is optional, your answers alone are enough for a routine.",
                  "لم تحلّلي صورة لبشرتك بعد. يمكنكِ إنشاء روتينك اعتمادًا على إجاباتك فقط.",
                )}
              </p>
            )}
          </section>
        </div>
      )}
    </Container>
  );
}
