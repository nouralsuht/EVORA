import "./footer.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useUser } from "@/customer";
import { ArrowUpRight, Menu, LogOut, Settings as SettingsIcon, X, Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/brand";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { useI18n } from "@/utils/i18n";
import { cn } from "@/utils/utils";
export function useNav() {
  const { tr } = useI18n();
  return [
    { href: "/dashboard", label: tr("Overview", "نظرة عامة") },
    { href: "/skin", label: tr("Skin", "البشرة") },
    { href: "/products", label: tr("My shelf", "رفّي") },
    { href: "/routine", label: tr("Routine", "الروتين") },
    { href: "/studio", label: tr("Studio", "الاستوديو") },
    { href: "/plans", label: tr("Plans", "الخطط") },
  ];
}
export function LangToggle({ className }) {
  const { lang, setLang, tr } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "en" ? "ar" : "en")}
      data-testid="button-toggle-language"
      aria-label={tr("Switch to Arabic", "التبديل إلى الإنجليزية")}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/15 px-3 text-xs font-semibold text-primary transition hover:bg-secondary",
        className,
      )}
    >
      <Languages className="h-3.5 w-3.5" />
      {lang === "en" ? "العربية" : "English"}
    </button>
  );
}
function UserMenu() {
  const { user, signOut } = useUser();
  const { tr } = useI18n();
  const [, setLocation] = useLocation();
  if (!user) return null;
  const name = user.firstName || user.email || "";
  const initials =
    (user.firstName?.[0] ?? name[0] ?? "L").toUpperCase() + (user.lastName?.[0] ?? "").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-testid="button-user-menu"
          className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[var(--orchid)] to-[var(--rose)] text-xs font-semibold text-white ring-2 ring-[#ebd6aa] dark:ring-border"
        >
          {user.avatar ? (
            <img src={user.avatar} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl">
        <DropdownMenuLabel
          className="truncate font-normal text-muted-foreground"
          data-testid="text-user-email"
        >
          {user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setLocation("/settings")} data-testid="menu-settings">
          <SettingsIcon className="h-4 w-4" /> {tr("Settings & privacy", "الإعدادات والخصوصية")}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void signOut()}
          data-testid="menu-sign-out"
        >
          <LogOut className="h-4 w-4" /> {tr("Sign out", "تسجيل الخروج")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function Shell({ children }) {
  const appNav = useNav();
  const [location] = useLocation();
  const { isSignedIn, user } = useUser();
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  const guestHome = location === "/" && !isSignedIn;
  const [section, setSection] = useState("#home");
  useEffect(() => {
    if (!guestHome) return;
    const update = () => {
      const marker = Math.max(90, window.innerHeight * 0.32);
      let current = "#home";
      for (const el of document.querySelectorAll("main #home, main #discover, main #how-it-works, main [data-nav-section]")) {
        if (el.getBoundingClientRect().top > marker) break;
        current = "#" + (el.dataset.navSection || el.id);
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 && document.getElementById("plans")) {
        current = "#plans";
      }
      setSection(current);
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [guestHome]);
  const currentHref = guestHome ? section : location;
  const links = useRef(null);
  useLayoutEffect(() => {
    const bar = links.current;
    if (!bar) return;
    const selected = bar.querySelector('a[aria-current]');
    if (!selected) { bar.style.setProperty("--pill-width", "0px"); return; }
    const place = () => {
      if (!bar.offsetWidth) return;
      bar.style.setProperty("--pill-x", selected.offsetLeft + "px");
      bar.style.setProperty("--pill-width", selected.offsetWidth + "px");
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(bar);
    bar.querySelectorAll("a").forEach(link => observer.observe(link));
    return () => observer.disconnect();
  }, [guestHome, currentHref, tr]);
  const nav = guestHome ? [
    { href: "#home", label: tr("Home", "الرئيسية") },
    { href: "#discover", label: tr("Features", "المزايا") },
    { href: "#how-it-works", label: tr("How It Works", "كيف يعمل") },
    { href: "#plans", label: tr("Plans", "الخطط") },
  ] : appNav;
  const NavLink = guestHome ? "a" : Link;
  const isAuthPage = location.startsWith("/sign-in") || location.startsWith("/sign-up");
  return (
    <div className={cn("min-h-[100dvh] bg-background", location !== "/" && "evora-inner")}>
      <header
        className={cn(
          "sticky top-0 z-40",
          "landing-nav",
        )}
      >
        <div className={cn("mx-auto flex h-16 items-center gap-6 px-5", guestHome ? "max-w-[1440px] sm:px-10 xl:px-16" : "max-w-[1280px] md:px-8")}>
          <Link href="/" data-testid="link-home" aria-label="EVORA">
            <Logo />
          </Link>
          {!isAuthPage && (
            <nav ref={links} className={cn("landing-links hidden flex-1 items-center justify-center gap-1 lg:flex", guestHome && "min-[880px]:flex")} aria-label={tr("Main", "الرئيسية")}>
              {nav.map((n) => {
                const active = currentHref === n.href;
                return (
                  <NavLink
                    key={n.href}
                    href={n.href}
                    aria-current={active ? (guestHome ? "location" : "page") : undefined}
                    data-testid={`link-nav-${n.href.slice(1)}`}
                    className={cn(
                      "relative rounded-full px-3.5 py-2 text-sm transition",
                      !guestHome && active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-secondary hover:text-primary",
                    )}
                  >
                    {n.label}
                  </NavLink>
                );
              })}
            </nav>
          )}
          <div className="ms-auto flex items-center gap-2">
            {isSignedIn && user && <NotificationBell key={user.id} userId={user.id} />}
            <div className={guestHome ? "flex items-center" : "contents"}>
              <ThemeToggle className={guestHome && "border-0 hover:bg-secondary"} />
              {guestHome && <span className="h-4 w-px bg-primary/20" />}
              <LangToggle className={guestHome && "border-0 px-2.5 hover:bg-secondary"} />
            </div>
            {isSignedIn ? (
              <UserMenu />
            ) : (
              !isAuthPage && (
                <>
                  <Link
                    href="/sign-in"
                    data-testid="link-sign-in"
                    className={cn("hidden text-sm font-medium text-primary", guestHome ? "h-10 items-center px-2.5 hover:underline sm:inline-flex" : "px-2 sm:inline")}
                  >
                    {tr("Log in", "دخول")}
                  </Link>
                  <Link
                    href="/sign-up"
                    data-testid="link-sign-up"
                    className={cn("hidden items-center bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-[var(--orchid)] sm:inline-flex", guestHome ? "h-10 gap-2 rounded-full px-[18px] shadow-sm" : "h-9 rounded-full")}
                  >
                    {tr("Get started", "ابدئي الآن")}
                    {guestHome && <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />}
                  </Link>
                </>
              )
            )}
            {!isAuthPage && (
              <button
                type="button"
                className={cn("grid h-9 w-9 place-items-center rounded-full border border-primary/15 text-primary lg:hidden", guestHome && "size-10 bg-primary text-primary-foreground min-[880px]:hidden")}
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                data-testid="button-mobile-menu"
              >
                {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                <span className="sr-only">{tr("Menu", "القائمة")}</span>
              </button>
            )}
          </div>
        </div>
        {open && (
          <nav className={cn("rise border-t border-border px-5 pb-5 pt-3 lg:hidden", guestHome && "min-[880px]:hidden")}>
            {(guestHome ? nav : [...nav, { href: "/settings", label: tr("Settings", "الإعدادات") }]).map((n) => (
              <NavLink
                key={n.href}
                href={n.href}
                aria-current={currentHref === n.href ? (guestHome ? "location" : "page") : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "block rounded-xl px-3 py-3 font-display text-xl",
                  currentHref === n.href ? "bg-secondary text-primary" : "text-primary/80",
                )}
              >
                {n.label}
              </NavLink>
            ))}
            {!isSignedIn && (
              <div className="mt-3 flex gap-2">
                <Link
                  href="/sign-in"
                  onClick={() => setOpen(false)}
                  className="flex-1 in-[.landing-nav]:border-0 rounded-full border border-primary/20 py-2.5 text-center text-sm text-primary"
                >
                  {tr("Log in", "دخول")}
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setOpen(false)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-center text-sm text-primary-foreground"
                >
                  {tr("Get started", "ابدئي الآن")}
                  {guestHome && <ArrowUpRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />}
                </Link>
              </div>
            )}
          </nav>
        )}
      </header>
      <main>{children}</main>
      <SiteFooter signedIn={isSignedIn} home={location === "/"} />
    </div>
  );
}
function SiteFooter({ signedIn, home }) {
  const { tr } = useI18n();
  const groups = [
    [tr("Explore", "استكشفي"), [
      ["/skin", tr("Skin analysis", "تحليل البشرة")],
      ["/studio", tr("Makeup studio", "استوديو المكياج")],
      ["/products", tr("My shelf", "رفّي")],
      ["/routine", tr("My routine", "روتيني")],
    ]],
    [tr("Account", "الحساب"), [
      ...(signedIn ? [["/dashboard", tr("Overview", "نظرة عامة")]] : [
        ["/sign-in", tr("Sign in", "تسجيل الدخول")],
        ["/sign-up", tr("Create account", "إنشاء حساب")],
      ]),
      [home ? "#plans" : "/plans", tr("Plans", "الخطط")],
      ["/settings", tr("Settings", "الإعدادات")],
    ]],
    [tr("Support", "المساعدة"), [
      ["/settings#feedback", tr("Send feedback", "شاركي رأيك")],
      ["/settings#privacy", tr("Privacy & data", "الخصوصية والبيانات")],
    ]],
  ];
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <a href="/" aria-label={tr("EVORA home", "الرئيسية")}>
            <img width="2172" height="724" src={import.meta.env.BASE_URL + "evora-ivory.svg"} alt="EVORA" />
          </a>
          <p>{tr("Explore your skin, try makeup and build a routine around the products you own.", "تعرّفي على بشرتك، وجرّبي المكياج، وابني روتينك بالمنتجات اللي عندك.")}</p>
        </div>
        {groups.map(([title, items]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {items.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          </nav>
        ))}
        <button type="button" aria-label={tr("Back to top", "العودة للأعلى")}
          onClick={() => window.scrollTo({top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"})}>
          <ArrowUpRight size={21} className="-rotate-45" aria-hidden="true" />
        </button>
      </div>
      <div className="footer-legal">
        <span dir="ltr">© {new Date().getFullYear()} EVORA</span>
        <span>{tr("Cosmetic guidance only, never a medical diagnosis. Makeup studio runs on your device.", "إرشادات تجميلية فقط، وليست تشخيصًا طبيًا. يعمل استوديو المكياج على جهازك.")}</span>
      </div>
    </footer>
  );
}
export function Container({ children, className }) {
  return (
    <div className={cn("mx-auto max-w-[1280px] px-5 pt-10 md:px-8 md:pt-14", className)}>{children}</div>
  );
}
