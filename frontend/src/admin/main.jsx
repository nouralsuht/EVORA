import { ThemeProvider } from "next-themes";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "../components/error-boundary.jsx";
import { AdminApp } from "./app.jsx";
import "./admin.css";
const element = document.getElementById("lumera-admin");
if (element)
  createRoot(element).render(
    <ErrorBoundary>
      <ThemeProvider attribute="class" storageKey="lumera-theme" defaultTheme="system" disableTransitionOnChange>
        <AdminApp />
      </ThemeProvider>
    </ErrorBoundary>,
  );
