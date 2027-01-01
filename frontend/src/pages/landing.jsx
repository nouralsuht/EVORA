import { Membership } from "./plans";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import "./landing.css";
import { Link } from "wouter";
import {
  ArrowUpRight,
  Bell,
  CalendarDays,
  Sun,
  Moon,
} from "lucide-react";
import { useI18n } from "@/utils/i18n";
const img = (n) => `${import.meta.env.BASE_URL}images/editorial/${n}.jpg`;
function Word({ progress, start, end, children }) {
  const opacity = useTransform(progress, [start, end], [.66, 1]);
  return <motion.span style={{ opacity }}>{children} </motion.span>;
}

function useEntranceMotion() {
  const root = useRef(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target.matches(".membership-grid article")) {
          entry.target.classList.toggle("plan-enter", entry.isIntersecting);
          continue;
        }
        if (!entry.isIntersecting) continue;
        const node = entry.target;
        observer.unobserve(node);
        const delay = Math.min(4, Array.from(node.parentElement.children).indexOf(node));
        node.animate([
          { opacity: 0, transform: "translateY(24px)" },
          { opacity: 1, transform: "translateY(0)" }
        ], { duration: 760, delay: delay * 65, easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" });
      }
    }, { rootMargin: "0px 0px -4% 0px" });
    root.current.querySelectorAll("h2, .feature-row, .look-choice, #how-it-works li, .ritual-copy h3, .ritual-copy li, .membership-grid article").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [reduced]);
  return root;
}

function HeadlineLine({ text, delay }) {
  const reduced = useReducedMotion();
  if (reduced) return text;
  // Animate whole Arabic words so the letters remain connected.
  const arabic = /[؀-ۿ]/.test(text);
  return <span aria-hidden="true">{(arabic ? text.split(" ") : Array.from(text)).map((part,i) => (
    <motion.span key={i} style={{display:"inline-block"}}
      initial={{ opacity: 0, y:"24%" }} animate={{ opacity:1, y:0 }}
      transition={{ delay:delay + i * (arabic ? .09 : .026), duration:.68, ease:[.2,.75,.25,1] }}>
      {arabic ? (i ? " " : "") + part : part === " " ? " " : part}
    </motion.span>
  ))}</span>;
}

function BeautyReel() {
  const { tr } = useI18n();
  const movie = useRef(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const video = movie.current;
    if (reduced) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.5) video.play().catch(() => {});
      else video.pause();
    }, { threshold: 0.5 });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [reduced]);

  return (
    <div className="reel-frame">
      <video
        ref={movie}
        src={import.meta.env.BASE_URL + "videos/evora-flow.mp4"}
        muted playsInline loop controls={!!reduced} preload="metadata"
        aria-label={tr("Skin analysis and virtual makeup", "تحليل البشرة وتجربة المكياج")}
      />
    </div>
  );
}

function Introduction() {
  const { tr } = useI18n();
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 48%"] });
  const copy = tr(
    "Start with your skin. Try a shade in your own light, explore the products on your shelf, and build a routine that fits your day.",
    "تعرّفي على بشرتك، وجرّبي درجات مكياج جديدة، ورتّبي روتينك اليومي باستخدام منتجاتك."
  );
  const words = copy.split(" ");
  return (
    <div className="beauty-intro">
      <p ref={ref}>{reduced ? copy : words.map((word, i) => (
        <Word key={i} progress={scrollYProgress} start={i / words.length} end={(i + 1) / words.length}>{word}</Word>
      ))}</p>
    </div>
  );
}

function Compare({ before, after, beforeAlt, afterAlt }) {
  const [v, setV] = useState(50);
  const { tr } = useI18n();
  return (
    <figure>
      <div
        className="relative isolate aspect-[409/436] overflow-hidden rounded-[1.35rem] bg-[#e6ccbd] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[#865e22]"
        dir="ltr"
      >
        {/* Match the reference crop on both portraits, keeping the slider in frame coordinates. */}
        <img
          src={before}
          alt={beforeAlt}
          width={880}
          height={1100}
          loading="lazy"
          className="absolute -left-[0.93%] -top-[5.67%] h-auto w-[102.33%] max-w-none"
        />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${v}%)` }}>
          <img
            src={after}
            alt={afterAlt}
            width={880}
            height={1100}
            className="absolute -left-[0.93%] -top-[5.67%] h-auto w-[102.33%] max-w-none"
          />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#fcfaf8]"
          style={{ left: `${v}%` }}
        />
        <div
          className="pointer-events-none absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fcfaf8] text-[#211e19] shadow-lg"
          style={{ left: `${v}%` }}
        >
          <span className="text-xs font-semibold">&#8596;</span>
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-[#fcfaf8]/85 px-3 py-1 text-[10px] font-semibold tracking-[.2em] text-[#211e19]">
          {tr("BEFORE", "قبل")}
        </span>
        <span className="absolute right-4 top-4 rounded-full bg-[var(--plum)]/85 px-3 py-1 text-[10px] font-semibold tracking-[.2em] text-[#fcfaf8]">
          {tr("AFTER", "بعد")}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={v}
          onChange={(e) => setV(Number(e.target.value))}
          aria-label={tr("Compare before and after", "قارني قبل وبعد")}
          data-testid="slider-compare"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 select-none"
        />
      </div>
    </figure>
  );
}
export default function Landing() {
  const { tr } = useI18n();
  const root = useEntranceMotion();
  const [look, setLook] = useState("rose");
  const looks = [
    {
      id: "natural",
      n: "01",
      name: tr("Natural Glow", "إشراقة طبيعية"),
      tags: tr("Fresh · Everyday · Radiant", "منعشة · يومية · مشرقة"),
    },
    {
      id: "rose",
      n: "02",
      name: tr("Soft Rose Glam", "وردي ناعم"),
      tags: tr("Romantic · Pink · Elegant", "رومانسية · وردية · أنيقة"),
    },
    {
      id: "bold",
      n: "03",
      name: tr("Bold Glam", "جرأة لافتة"),
      tags: tr("Defined · Evening · Statement", "محددة · مسائية · لافتة"),
    },
    {
      id: "smokey",
      n: "04",
      name: tr("Smokey Eyes", "عيون دخانية"),
      tags: tr("Smokey · Dramatic · Evening", "دخانية · درامية · مسائية"),
    },
  ];
  return (
    <div ref={root} className="editorial overflow-x-clip">
      <section id="home" aria-labelledby="landing-title">
        <div className="intro-copy">
          <h1 aria-label={tr("Your skin, your signature.", "بشرتك، بصمتكِ الخاصة.")} id="landing-title" className="landing-headline">
            <HeadlineLine text={tr("Your skin,", "بشرتك،")} delay={0} />
            <em><HeadlineLine text={tr("your signature.", "بصمتكِ الخاصة.")} delay={.2} /></em>
          </h1>
          <p className="landing-summary">
            {tr("Explore your skin, discover your colors and try makeup on your photo or live camera.", "تعرّفي على بشرتك، واكتشفي الألوان التي تناسبك، وجرّبي المكياج على صورتك أو بالكاميرا مباشرةً.")}
          </p>
          <div className="landing-actions">
            <Link href="/skin" data-testid="link-hero-skin" className="skin-cta">
              {tr("Start skin analysis", "ابدئي تحليل البشرة")} <ArrowUpRight size={17} className="rtl:-scale-x-100" />
            </Link>
            <Link href="/studio" data-testid="link-hero-studio" className="makeup-cta">
              {tr("Try makeup", "جرّبي المكياج")} <ArrowUpRight size={17} className="rtl:-scale-x-100" />
            </Link>
          </div>
        </div>
        <BeautyReel />
      </section>
      <Introduction />
      {/* SKINCARE */}
      <section id="how-it-works" className="mx-auto grid max-w-[1280px] items-stretch gap-14 px-5 py-24 md:px-8 lg:grid-cols-2">
        <div className="relative order-2 lg:order-1">
          <Compare
              before={img("bare")}
              after={img("rose")}
              beforeAlt={tr("Styling portrait before makeup", "صورة توضيحية قبل المكياج")}
              afterAlt={tr("Styling portrait after makeup", "صورة توضيحية بعد المكياج")}
            />
        </div>
        <div className="order-1 lg:order-2">
          <p className="eyebrow">{tr("Personalized skincare", "عناية مخصصة")}</p>
          <h2 className="font-display mt-4 text-5xl leading-[1.02] text-primary">
            {tr("Your skin deserves", "عناية تناسب")}
            <br />
            <em className="display-em">{tr("its own story.", "بشرتك وحدك.")}</em>
          </h2>
          <ol className="mt-10 space-y-6">
            {[
              [
                tr("Explore your skin profile", "تعرّفي على بشرتك"),
                tr(
                  "Five short questions, plus safety notes like pregnancy.",
                  "أجيبي عن خمسة أسئلة، ثم حدّدي ما ينبغي مراعاته عند اختيار منتجاتك.",
                ),
              ],
              [
                tr("Organize your products", "نظّمي منتجاتك"),
                tr("A shelf of what you already own.", "اجمعي منتجاتك في مكان واحد."),
              ],
              [
                tr("Build your routine", "صمّمي روتينك"),
                tr("Morning and evening rituals from your shelf.", "خطوات صباحية ومسائية باستخدام منتجاتك."),
              ],
              [
                tr("Stay on rhythm", "واظبي على روتينك"),
                tr("Reminders in the app, or added to your calendar.", "اختاري تذكيرات داخل التطبيق أو أضيفيها إلى تقويمك."),
              ],
            ].map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.25rem_1fr] gap-5 border-b border-border pb-6 last:border-0 last:pb-0">
                <span className="font-display text-3xl italic text-[var(--accent-gold)]">0{i + 1}</span>
                <div>
                  <h3 className="font-medium text-primary">{t}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="discover" className="mx-auto max-w-[1280px] px-5 py-24 md:px-8">
        <div className="feature-layout">
          <div>
            <p className="eyebrow">{tr("Explore EVORA", "اكتشفي EVORA")}</p>
            <h2 className="font-display mt-4 text-5xl leading-[1.02] text-primary">
              {tr("Your beauty.", "جمالك،")}
              <br />
              <em className="display-em">{tr("Your experience.", "على طريقتك.")}</em>
            </h2>
          </div>
          <div className="feature-index">
            {[
              {
                photo: "feature-makeup.jpg",
                n: "01",
                t: tr("Private makeup studio", "تجربة المكياج الافتراضية"),
                d: tr(
                  "Lipstick, blush and eyeshadow follow 478 landmarks of your face, live or on a photo. Nothing is uploaded.",
                  "جرّبي أحمر الشفاه وأحمر الخدود وظلال العيون. يتتبّع الاستوديو ٤٧٨ نقطة على وجهك، وتبقى الصورة على جهازك.",
                ),
                href: "/studio",
              },
              {
                photo: "feature-scan.jpg",
                n: "02",
                t: tr("Skin profile & photo read", "تحليل البشرة"),
                d: tr(
                  "Five questions, then an optional photo for cosmetic observations, with clear limits.",
                  "أجيبي عن خمسة أسئلة، وأضيفي صورة إذا رغبتِ في تحليل التفاصيل الظاهرة على بشرتك.",
                ),
                href: "/skin",
              },
              {
                photo: "feature-shelf.jpg",
                n: "03",
                t: tr("Your shelf, read for you", "قراءة ملصقات المنتجات"),
                d: tr(
                  "Photograph a label front and back. You confirm every word before it is saved.",
                  "صوّري العبوة من الأمام والخلف، ثم راجعي بيانات المنتج قبل حفظها.",
                ),
                href: "/products",
              },
              {
                photo: "feature-routine.jpg",
                n: "04",
                t: tr("A routine that fits", "روتين يناسبك"),
                d: tr(
                  "Morning and evening steps built around what you own, plus gaps worth filling.",
                  "رتّبي منتجاتك في روتين صباحي ومسائي مع اقتراحات لاستكماله.",
                ),
                href: "/routine",
              },
            ].map((f) => (
              <Link
                key={f.n}
                href={f.href}
                data-testid={`card-feature-${f.n}`}
                className="feature-row group"
              >
                <span>{f.n}</span>
                <img src={import.meta.env.BASE_URL + "images/" + f.photo} loading="lazy" alt="" />
                <h3>{f.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.d}</p>
                <ArrowUpRight className="mt-6 h-4 w-4 text-[var(--rose)] transition group-hover:translate-x-1 rtl:-scale-x-100" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* STUDIO LOOKS */}
      <section className="look-book">
          <div>
            <p className="eyebrow">{tr("Curated beauty looks", "إطلالات منتقاة")}</p>
            <h2 className="font-display mt-4 text-5xl leading-[1.02]">
              {tr("Find your", "اختاري")}
              {" "}
              <em className="italic">{tr("beauty mood.", "إطلالتك.")}</em>
            </h2>
            <p className="mt-5 max-w-md">
              {tr(
                "Each mood is a starting palette in the studio. Apply it to your own face, then tune every shade.",
                "جرّبي إطلالة جاهزة على صورتك، ثم عدّلي درجاتها كما تحبّين.",
              )}
            </p>
            <div className="look-grid">
              {looks.map((l) => (
                <Link
                  key={l.id}
                  href={`/studio?look=${l.id}`}
                  onMouseEnter={() => setLook(l.id)}
                  onFocus={() => setLook(l.id)}
                  data-testid={`button-look-${l.id}`}
                  className="look-choice" data-active={look === l.id}
                >
                  <div className="look-photo"><img loading="lazy" src={img(l.id)} alt="" /><span>{l.n}</span></div>
                  <span className="flex-1">
                    <strong className="font-display block text-xl font-medium">{l.name}</strong>
                    <small>{l.tags}</small>
                  </span>
                  <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
                </Link>
              ))}
            </div>
            <Link
              href={`/studio?look=${look}`}
              data-testid="link-open-studio"
              className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 text-primary-foreground"
            >
              {tr("Open the studio", "افتحي الاستوديو")} <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
          </div>
      </section>

      {/* ROUTINE */}
      <section data-nav-section="how-it-works" className="ritual py-12 md:py-16">
        <div className="mx-auto max-w-[1280px] px-5 md:px-8">
          <div className="text-center">
            <p className="eyebrow">{tr("Your daily beauty ritual", "روتين العناية اليومي")}</p>
            <h2 className="font-display mt-4 text-5xl leading-[1.02] text-primary">
              {tr("A little routine.", "خطوات بسيطة،")}{" "}
              <em className="display-em">{tr("A lot of care.", "عناية كل يوم.")}</em>
            </h2>
          </div>
          <div className="ritual-stack">
            {[
              {

                t: tr("Morning ritual", "روتين الصباح"),
                s: [
                  tr("Gentle cleanser", "منظف لطيف"),
                  tr("Moisturizer", "مرطب"),
                  tr("Broad-spectrum sunscreen", "واقي شمس واسع الطيف"),
                ],
              },
              {

                t: tr("Evening ritual", "روتين المساء"),
                s: [
                  tr("Makeup removal", "إزالة المكياج"),
                  tr("Gentle cleanser", "منظف لطيف"),
                  tr("Moisturizer", "مرطب"),
                ],
              },
            ].map((r, index) => (
              <article key={r.t}>
                <div className="ritual-photo"><img loading="lazy" alt="" src={img(index ? "evening" : "morning")} /></div>
                <div className="ritual-copy">
                <div className="ritual-number"><span>{index ? "II" : "I"} — {r.t}</span><small>0{index+1}</small></div>
                <h3 className="font-display mt-5 text-3xl text-primary">{r.t}</h3>
                <ul className="mt-5 space-y-3">
                  {r.s.map((x, i) => (
                    <li key={x} className="flex gap-4 text-sm">
                      <span className="text-[var(--rose)]">0{i + 1}</span>
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
              </article>
            ))}
            <article>
              <div className="ritual-photo"><img loading="lazy" alt="" src={img("reminders")} /></div>
              <div className="ritual-copy">
                <div className="ritual-number"><span>III — {tr("Reminders","التذكيرات")}</span><small>03</small></div>
                <h3>{tr("Your schedule", "مواعيدك")}</h3>
          <div className="rounded-3xl border bg-secondary/40 p-4 sm:p-5">
            <p className="mb-3 px-2 text-sm font-medium text-muted-foreground">
              {tr("Example schedule", "مثال على المواعيد")}
            </p>
            <ul className="space-y-2">
              {[
                {
                  Icon: Sun,
                  title: tr("Morning routine", "روتين الصباح"),
                  value: tr("8:00 AM", "٨:٠٠ صباحًا"),
                },
                {
                  Icon: Moon,
                  title: tr("Evening routine", "روتين المساء"),
                  value: tr("9:00 PM", "٩:٠٠ مساءً"),
                },
                { Icon: CalendarDays, title: tr("Calendar export", "إضافة للتقويم"), value: ".ics" },
              ].map(({ Icon, title, value }) => (
                <li
                  key={title}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border bg-card px-4 py-3.5 text-sm"
                >
                  <span className="flex items-center gap-3 font-medium text-primary">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--rose)]" />
                    {title}
                  </span>
                  <span className="text-muted-foreground">{value}</span>
                </li>
              ))}
            </ul>
          </div>

              </div>
            </article>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="landing-reminders-title"
        data-nav-section="discover" className="reminder-banner"
      >
        <img loading="lazy" src={img("banner")} alt="" />
        <div className="reminder-grid">
          <div>
            <Bell aria-hidden="true" className="size-6 text-[var(--rose)]" />
            <h2
              id="landing-reminders-title"
              className="mt-5 font-display text-4xl leading-tight text-primary sm:text-5xl"
            >
              {tr("Make time for", "خصّصي وقتًا")}{" "}
              <em className="display-em">{tr("your routine.", "لروتينك.")}</em>
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              {tr(
                "Choose when you want a reminder, or add your routine to your calendar.",
                "اختاري وقت التذكير المناسب لكِ أو أضيفي روتينك إلى التقويم.",
              )}
            </p>
            <Link
              href="/settings#reminders"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {tr("Set up reminders", "اضبطي التذكيرات")}
              <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            </Link>
          </div>
        </div>
      </section>

      <section id="plans" className="final-invite" data-nav-section="plans" aria-labelledby="invite-title">
        <h2 id="invite-title">
          {tr("Choose your ", "اختاري ")}<em>{tr("plan.", "خطتك.")}</em>
        </h2>
        <Membership embedded />
        <Link className="studio-note" href="/studio">
            {tr("Try makeup free without an account", "جرّبي المكياج مجانًا بدون حساب")}
          </Link>
      </section>
    </div>
  );
}
