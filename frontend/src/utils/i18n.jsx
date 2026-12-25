import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
const Ctx = createContext(null);
export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      return localStorage.getItem("lumera-lang") === "ar" ? "ar" : "en";
    } catch {
      return "en";
    }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("lumera-lang", lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);
  const setLang = useCallback((l) => setLangState(l), []);
  const tr = useCallback((en, ar) => (lang === "ar" ? ar : en), [lang]);
  const value = useMemo(
    () => ({ lang, setLang, tr, dir: lang === "ar" ? "rtl" : "ltr" }),
    [lang, setLang, tr],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside LanguageProvider");
  return v;
}
export function formatDate(iso, lang) {
  try {
    return new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
