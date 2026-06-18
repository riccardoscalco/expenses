import { describe, expect, it } from "vitest";

import { normalizeLanguage } from "./i18n";

describe("normalizeLanguage", () => {
  it.each([
    ["it-IT", "it"],
    ["it", "it"],
    ["en-US", "en"],
    ["en-GB", "en"],
    ["fr-FR", "en"],
    [undefined, "en"],
  ] as const)("maps %s to %s", (input, expected) => {
    expect(normalizeLanguage(input)).toBe(expected);
  });
});
