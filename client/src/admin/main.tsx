import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "../components/error-boundary";
import { AdminApp } from "./app";
import "./admin.css";

const element = document.getElementById("lumera-admin");
if (element) createRoot(element).render(<ErrorBoundary><AdminApp /></ErrorBoundary>);
