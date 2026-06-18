import "fake-indexeddb/auto";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import i18n from "../i18n";
import { LanguageProvider } from "../i18n/LanguageProvider";
import { db, getLanguageSetting } from "../lib/db";
import { SettingsPage } from "./SettingsPage";

function renderSettingsPage() {
  render(
    <LanguageProvider>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </LanguageProvider>
  );
}

describe("SettingsPage language selector", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await i18n.changeLanguage("en");
  });

  afterEach(async () => {
    await db.delete();
    await i18n.changeLanguage("en");
  });

  it("renders Italian UI text after selecting Italian and persists the choice", async () => {
    const user = userEvent.setup();

    renderSettingsPage();

    await user.selectOptions(screen.getByLabelText("Language"), "it");

    expect(await screen.findByText("Impostazioni")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gestisci impostazioni app" })).toBeInTheDocument();
    expect(screen.getByText("Scegli la lingua usata nell'app.")).toBeInTheDocument();
    expect(screen.getByText("Gestisci le categorie usate per organizzare le spese.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gestisci categorie" })).toBeInTheDocument();
    await waitFor(async () => {
      await expect(getLanguageSetting()).resolves.toBe("it");
    });
  });
});
