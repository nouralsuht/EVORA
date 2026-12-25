import { RequestProgress } from "../components/loading-progress";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type MouseEvent } from "react";
import { QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { adminRequest } from "./api";
import { Overview, type OverviewData } from "./overview";
import { Customers } from "./customers";
import { Feedback } from "./feedback";
import { AiUsage } from "./ai-usage";
import { ProductsManagement } from "./products";

const sections = [
  { id: "overview", path: "/admin/login#admin-stats", label: "Overview" },
  { id: "review", path: "/admin/reviews", label: "Reviews" },
  { id: "feedback", path: "/admin/feedback", label: "Feedback inbox" },
  { id: "customers", path: "/admin/customers", label: "Customers" },
  { id: "products", path: "/admin/products", label: "Products Management" },
  { id: "ai-usage", path: "/admin/ai-usage", label: "AI Usage" },
] as const;

const legacyHashPages = new Map<string, (typeof sections)[number]["id"]>([
  ["#admin-customers", "customers"],
  ["#admin-feedback", "feedback"],
  ["#admin-ratings", "review"],
]);

function currentSection() {
  const legacy = legacyHashPages.get(window.location.hash);
  return legacy ?? sections.find(({ path }) => path === window.location.pathname)?.id ?? "overview";
}

function subscribeToLocation(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener("hashchange", onChange);
  };
}

function navigate(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (window.location.href === event.currentTarget.href) return;
  window.history.pushState(null, "", event.currentTarget.href);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

type Session = { token: string; overview: OverviewData };

function Login({ message, onSignIn }: { message: string; onSignIn: (session: Session) => void }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const login = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const { token } = await adminRequest<{ token?: string }>("login", { method: "POST", body: credentials });
      if (!token) throw new Error("The server did not return a token.");
      const overview = await adminRequest<OverviewData>("overview", { token });
      return { token, overview };
    },
    onSuccess: onSignIn,
  });

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (login.isPending) return;
    const data = new FormData(event.currentTarget);
    login.mutate({ email: String(data.get("email")), password: String(data.get("password")) });
  }

  return (
    <section className="admin-access" aria-labelledby="admin-access-title">
      <div className="access-heading">
        <span className="brand-mark" aria-hidden="true">✦</span>
        <h1 id="admin-access-title" className="admin-login-title">Admin sign in</h1>
        <p>Sign in to manage your LUMÉRA workspace.</p>
      </div>
      <form id="admin-login-form" onSubmit={signIn}>
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required />
        <label htmlFor="password">Password</label>
        <div className="password-field">
          <input id="password" name="password" type={passwordVisible ? "text" : "password"} autoComplete="current-password" required />
          <button id="toggle-admin-password" type="button" aria-controls="password" aria-pressed={passwordVisible} aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible(!passwordVisible)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
              <circle cx="12" cy="12" r="2.5" />
              <path className="eye-slash" d="m3 3 18 18" />
            </svg>
          </button>
        </div>
        <button type="submit" className="admin-sign-in" disabled={login.isPending}>Sign in <span aria-hidden="true">→</span></button>
      </form>
      <p id="login-message" role="status">{login.isPending ? "Signing in." : login.error?.message ?? message}</p>
    </section>
  );
}

function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header className="admin-header">
      <div className="admin-header-inner">
        <a href="/" className="admin-brand"><span className="brand-mark" aria-hidden="true">✦</span>LUMÉRA <small>Admin</small></a>
        {children}
      </div>
    </header>
  );
}

function Workspace({ session, onSignOut }: { session: Session; onSignOut: () => void }) {
  const section = useSyncExternalStore(subscribeToLocation, currentSection);
  const { token, overview } = session;
  const logout = useMutation({
    mutationFn: () => adminRequest("logout", { method: "POST", token }),
    onSuccess: onSignOut,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [section]);

  return (
    <>
      <Header><button id="admin-logout" type="button" disabled={logout.isPending} onClick={() => logout.mutate()}>Sign out</button></Header>
      <div id="admin-shell" className="admin-shell with-sidebar">
        <nav id="admin-sidebar" className="admin-sidebar panel" aria-label="Admin navigation">
          <div className="sidebar-identity">✦ <strong>LUMÉRA</strong></div>
          {sections.map(({ id, path, label }) => (
            <a key={id} href={path} aria-current={section === id ? "location" : undefined} onClick={navigate}>{label}</a>
          ))}
        </nav>
        <main className="admin-main">
          {logout.isError && <p role="alert">{logout.error.message}</p>}
          {section === "overview" && <Overview token={token} initialData={overview} />}
          {section === "products" && <ProductsManagement token={token} />}
          <Customers token={token} active={section === "customers"} />
          <Feedback token={token} mode="review" active={section === "review"} />
          <Feedback token={token} mode="feedback" active={section === "feedback"} />
          {section === "ai-usage" && <AiUsage token={token} onNavigate={navigate} />}
        </main>
      </div>
    </>
  );
}

function SessionWorkspace({ session, onSignOut }: { session: Session; onSignOut: () => void }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <RequestProgress />
      <Workspace session={session} onSignOut={onSignOut} />
    </QueryClientProvider>
  );
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loginClient] = useState(() => new QueryClient());

  if (session) {
    return <SessionWorkspace session={session} onSignOut={() => { setSignedOut(true); setSession(null); }} />;
  }
  return (
    <QueryClientProvider client={loginClient}>
      <RequestProgress />
      <Header />
      <div id="admin-shell" className="admin-shell">
        <main className="admin-main">
          <Login message={signedOut ? "Signed out successfully." : ""} onSignIn={(data) => { loginClient.clear(); setSession(data); }} />
        </main>
      </div>
    </QueryClientProvider>
  );
}
