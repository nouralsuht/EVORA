import { CustomerProvider } from "@/customer";
import "./experience.css";
import { useRef } from "react";
import { StudioTransfer } from "@/components/color-makeup";
import { RequestProgress } from "@/components/loading-progress";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Shell } from "@/components/shell";
import { ReminderRunner } from "@/components/reminder-runner";
import { LanguageProvider, useI18n } from "@/utils/i18n";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import AdminOverview from "@/pages/admin-overview";
import Skin from "@/pages/skin";
import Products from "@/pages/products";
import Routine from "@/pages/routine";
import Studio from "@/pages/studio";
import Settings from "@/pages/settings";
import Plans from "@/pages/plans";
import { AccountPage } from "@/pages/auth";
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
function RoutedErrorBoundary({ children }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}
function Routes() {
  const transfer=useRef(null);
  return (
    <Shell>
      <StudioTransfer.Provider value={transfer}>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/" component={Landing} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/admin" component={AdminOverview} />
          <Route path="/skin" component={Skin} />
          <Route path="/products" component={Products} />
          <Route path="/routine" component={Routine} />
          <Route path="/studio" component={Studio} />
          <Route path="/settings" component={Settings} />
          <Route path="/plans" component={Plans} />
          <Route path="/sign-in/*?" component={AccountPage} />
          <Route path="/sign-up/*?" component={AccountPage} />
          <Route component={NotFound} />
        </Switch>
      </RoutedErrorBoundary>
      </StudioTransfer.Provider>
    </Shell>
  );
}
function AppRoutes() {
  const { lang } = useI18n();
  return (
    <QueryClientProvider client={queryClient}>
      <CustomerProvider>
        <RequestProgress ar={lang === "ar"} />
        <ReminderRunner />
        <TooltipProvider>
          <Routes />
          <Toaster />
        </TooltipProvider>
      </CustomerProvider>
    </QueryClientProvider>
  );
}
function App() {
  return (
    <ThemeProvider
      attribute="class"
      storageKey="lumera-theme"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <LanguageProvider>
        <WouterRouter base={basePath}>
          <AppRoutes />
        </WouterRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}
export default App;
