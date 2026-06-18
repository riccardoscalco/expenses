import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import i18n, { normalizeLanguage, type SupportedLanguage } from "../i18n";
import { getLanguageSetting, saveLanguageSetting } from "../lib/db";

type LanguageContextValue = {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => Promise<void>;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { i18n: reactI18n } = useTranslation();
  const [language, setLanguageState] = useState<SupportedLanguage>(() =>
    normalizeLanguage(reactI18n.language)
  );

  useEffect(() => {
    let isCurrent = true;

    getLanguageSetting()
      .then((storedLanguage) => {
        if (!isCurrent || !storedLanguage) {
          return;
        }

        setLanguageState(storedLanguage);
        void i18n.changeLanguage(storedLanguage);
      })
      .catch(() => {
        // Browser language remains the recoverable fallback.
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      async setLanguage(nextLanguage) {
        setLanguageState(nextLanguage);
        await i18n.changeLanguage(nextLanguage);
        await saveLanguageSetting(nextLanguage);
      },
    }),
    [language]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
