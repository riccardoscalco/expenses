import "fake-indexeddb/auto";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import i18n from "../i18n";
import { db, getLanguageSetting } from "../lib/db";
import { useLanguage } from "./LanguageContext";
import { LanguageProvider } from "./LanguageProvider";

function LanguageProbe() {
  const { language, refreshLanguage, setLanguage } = useLanguage();

  return (
    <div>
      <p data-testid="language">{language}</p>
      <button type="button" onClick={() => void setLanguage("it")}>
        Set Italian
      </button>
      <button type="button" onClick={() => void refreshLanguage()}>
        Refresh language
      </button>
    </div>
  );
}

describe("LanguageProvider", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    await db.delete();
    await i18n.changeLanguage("en");
  });

  it("refreshes to the normalized i18next language when no saved language exists", async () => {
    const user = userEvent.setup();

    render(
      <LanguageProvider>
        <LanguageProbe />
      </LanguageProvider>
    );

    await user.click(screen.getByRole("button", { name: "Set Italian" }));

    await waitFor(() => expect(screen.getByTestId("language")).toHaveTextContent("it"));
    await expect(getLanguageSetting()).resolves.toBe("it");

    await db.settings.clear();
    await i18n.changeLanguage("en");
    await user.click(screen.getByRole("button", { name: "Refresh language" }));

    await waitFor(() => expect(screen.getByTestId("language")).toHaveTextContent("en"));
    await expect(getLanguageSetting()).resolves.toBeUndefined();
  });
});
