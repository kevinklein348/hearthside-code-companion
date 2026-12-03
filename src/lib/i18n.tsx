import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { DE_STRINGS, type AppStrings } from "@/lib/i18n-de";
import { EN_STRINGS } from "@/lib/i18n-en";
import { loadSettings, setAppLanguage, type AppLanguage } from "@/lib/settings";

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: AppStrings;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "de",
  setLanguage: () => {},
  t: DE_STRINGS,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>("de");

  useEffect(() => {
    const syncFromSettings = () => {
      const next = loadSettings().language;
      setLanguageState(next);
      document.documentElement.lang = next;
    };
    syncFromSettings();
    window.addEventListener("nodus:settings-changed", syncFromSettings);
    return () => window.removeEventListener("nodus:settings-changed", syncFromSettings);
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
    setAppLanguage(lang);
  }, []);

  const t = language === "en" ? EN_STRINGS : DE_STRINGS;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}