import { describe, expect, it } from "vitest";

import { formatMoney, parseAmountToCents } from "./money";

describe("parseAmountToCents", () => {
  it.each([
    ["12", 1200],
    ["12.50", 1250],
    ["12,50", 1250],
    [" 12.50 ", 1250],
    ["12.5", 1250],
  ])("parses %s", (input, expected) => {
    expect(parseAmountToCents(input)).toBe(expected);
  });

  it.each(["", "   ", "0", "0.00", "-1", "abc", "12.345"])(
    "returns null for invalid input %s",
    (input) => {
      expect(parseAmountToCents(input)).toBeNull();
    }
  );
});

describe("formatMoney", () => {
  it("formats zero as a zero-value currency amount", () => {
    expect(formatMoney(0).replace(/\D/g, "")).toMatch(/^0+$/);
  });

  it("formats cents as the equivalent currency amount", () => {
    expect(formatMoney(1250).replace(/\D/g, "")).toBe("1250");
  });
});
