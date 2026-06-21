import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import i18n, { normalizeLanguage, type SupportedLanguage } from "../i18n";
import { getLanguageSetting, saveLanguageSetting } from "../lib/db";
import { LanguageContext, type LanguageContextValue } from "./LanguageContext";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { i18n: reactI18n } = useTranslation();
  const [language, setLanguageState] = useState<SupportedLanguage>(() =>
    normalizeLanguage(reactI18n.language)
  );

  async function refreshLanguage() {
    const storedLanguage = await getLanguageSetting();

    if (!storedLanguage) {
      setLanguageState(normalizeLanguage(i18n.language));
      return;
    }

    setLanguageState(storedLanguage);
    await i18n.changeLanguage(storedLanguage);
  }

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
      refreshLanguage,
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
