import { getThemeSetting, saveThemeSetting } from "./db";
import { supportedThemes, type AppTheme } from "../types";

export const defaultTheme: AppTheme = "neutral";

export function normalizeTheme(theme?: string | null): AppTheme {
  return supportedThemes.includes(theme as AppTheme) ? (theme as AppTheme) : defaultTheme;
}

export async function getStoredTheme(): Promise<AppTheme> {
  try {
    return normalizeTheme(await getThemeSetting());
  } catch {
    return defaultTheme;
  }
}

export function applyTheme(theme: AppTheme) {
  if (typeof document === "undefined") {
    return;
  }

  document.documentElement.dataset.theme = theme;
}

export async function setStoredTheme(theme: AppTheme) {
  const normalizedTheme = normalizeTheme(theme);

  applyTheme(normalizedTheme);
  await saveThemeSetting(normalizedTheme);
}

export async function applyStoredTheme() {
  const theme = await getStoredTheme();
  applyTheme(theme);

  return theme;
}
