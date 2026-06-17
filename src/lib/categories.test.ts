import { describe, expect, it } from "vitest";

import { getCategoryName } from "./categories";

describe("getCategoryName", () => {
  it("returns the display name for a known category id", () => {
    expect(getCategoryName("groceries")).toBe("Groceries");
  });

  it("returns Unknown for an unknown category id", () => {
    expect(getCategoryName("missing")).toBe("Unknown");
  });
});
