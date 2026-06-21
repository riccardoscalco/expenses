import { createContext, useContext } from "react";

import type { SupportedLanguage } from "../i18n";

export type LanguageContextValue = {
  language: SupportedLanguage;
  refreshLanguage: () => Promise<void>;
  setLanguage: (language: SupportedLanguage) => Promise<void>;
};

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
