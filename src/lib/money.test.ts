import { describe, expect, it } from "vitest";

import { formatMoney, parseAmountToCents } from "./money";

describe("parseAmountToCents", () => {
  it.each([
    ["12", 1200],
    ["12.50", 1250],
    ["12,50", 1250],
    [" 12.50 ", 1250],
    ["12.5", 1250],
    ["-12", -1200],
    ["-12.50", -1250],
    ["-12,50", -1250],
    [" -12.5 ", -1250],
  ])("parses %s", (input, expected) => {
    expect(parseAmountToCents(input)).toBe(expected);
  });

  it.each(["", "   ", "0", "0.00", "-0", "-0.00", "abc", "12.345"])(
    "returns null for invalid input %s",
    (input) => {
      expect(parseAmountToCents(input)).toBeNull();
    }
  );
});

describe("formatMoney", () => {
  it.each([
    [0, "0,00\u00a0€"],
    [1250, "12,50\u00a0€"],
    [123456, "1.234,56\u00a0€"],
  ])("formats %s cents using European Euro formatting", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });
});
