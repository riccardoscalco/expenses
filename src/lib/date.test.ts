import { describe, expect, it, vi } from "vitest";

import {
  currentMonthLastIsoDate,
  formatExpenseDayLabel,
  formatMonthLabel,
  getMonthRange,
  isValidIsoDate,
  isValidMonthKey,
  monthKeyFromIsoDate,
  shiftMonth,
} from "./date";

describe("isValidMonthKey", () => {
  it("accepts valid months in YYYY-MM format", () => {
    expect(isValidMonthKey("2026-01")).toBe(true);
    expect(isValidMonthKey("2026-12")).toBe(true);
  });

  it.each([null, "", "2026-1", "26-01", "2026/01", "2026-00", "2026-13"])(
    "rejects %s",
    (value) => {
      expect(isValidMonthKey(value)).toBe(false);
    }
  );
});

describe("isValidIsoDate", () => {
  it("accepts valid ISO dates", () => {
    expect(isValidIsoDate("2026-06-17")).toBe(true);
  });

  it.each(["", "2026-6-17", "2026/06/17", "2026-02-30"])(
    "rejects %s",
    (value) => {
      expect(isValidIsoDate(value)).toBe(false);
    }
  );
});

describe("getMonthRange", () => {
  it("returns an inclusive first day and exclusive next month day", () => {
    expect(getMonthRange("2026-06")).toEqual({
      startDate: "2026-06-01",
      nextMonthDate: "2026-07-01",
    });
  });

  it("handles a year boundary month", () => {
    expect(getMonthRange("2026-12")).toEqual({
      startDate: "2026-12-01",
      nextMonthDate: "2027-01-01",
    });
  });
});

describe("currentMonthLastIsoDate", () => {
  it("returns the last local date of the current month", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 17, 12, 0, 0));

    expect(currentMonthLastIsoDate()).toBe("2026-06-30");

    vi.useRealTimers();
  });

  it("handles leap-year February", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2028, 1, 10, 12, 0, 0));

    expect(currentMonthLastIsoDate()).toBe("2028-02-29");

    vi.useRealTimers();
  });
});

describe("shiftMonth", () => {
  it("moves to previous and next months", () => {
    expect(shiftMonth("2026-06", -1)).toBe("2026-05");
    expect(shiftMonth("2026-06", 1)).toBe("2026-07");
  });

  it("handles year transitions in both directions", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
});

describe("monthKeyFromIsoDate", () => {
  it("returns the YYYY-MM prefix", () => {
    expect(monthKeyFromIsoDate("2026-06-17")).toBe("2026-06");
  });
});

describe("formatMonthLabel", () => {
  it("localizes month labels in English and Italian", () => {
    expect(formatMonthLabel("2026-06", "en")).toBe("June 2026");
    expect(formatMonthLabel("2026-06", "it")).toBe("giugno 2026");
  });
});

describe("formatExpenseDayLabel", () => {
  it("localizes weekday and day labels in English and Italian", () => {
    expect(formatExpenseDayLabel("2026-06-17", "en")).toBe("Wednesday 17");
    expect(formatExpenseDayLabel("2026-06-17", "it")).toBe("mercoledì 17");
  });
});
