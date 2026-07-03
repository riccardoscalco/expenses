import type { SupportedLanguage } from "../i18n";

export function todayIsoDate() {
  const now = new Date();
  return formatIsoDate(now);
}

export function currentMonthKey() {
  return todayIsoDate().slice(0, 7);
}

export function currentMonthLastIsoDate() {
  const now = new Date();
  return formatIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0));
}

export function isValidMonthKey(value: string | null): value is string {
  return Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value));
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00`);
  return formatIsoDate(date) === value;
}

export function getMonthRange(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const start = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);

  return {
    startDate: formatIsoDate(start),
    nextMonthDate: formatIsoDate(next),
  };
}

export function shiftMonth(monthKey: string, offset: number) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + offset, 1);

  return formatMonthKey(date);
}

export function formatMonthLabel(monthKey: string, language: SupportedLanguage = "en") {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat(language === "it" ? "it-IT" : "en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

export function formatExpenseDayLabel(isoDate: string, language: SupportedLanguage = "en") {
  const [year, month, day] = isoDate.split("-").map(Number);
  const parts = new Intl.DateTimeFormat(language === "it" ? "it-IT" : "en-US", {
    weekday: "long",
    day: "numeric",
  }).formatToParts(new Date(year, month - 1, day));
  const weekdayPart = parts.find((part) => part.type === "weekday")?.value ?? "";
  const dayPart = parts.find((part) => part.type === "day")?.value ?? "";

  return `${weekdayPart} ${dayPart}`.trim();
}

export function monthKeyFromIsoDate(date: string) {
  return date.slice(0, 7);
}

function formatIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatMonthKey(date: Date) {
  return formatIsoDate(date).slice(0, 7);
}
