import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { themeMessages } from "../messages/theme";
import { themeStorageKey } from "../lib/theme";
import { ThemeProvider } from "./theme-provider";
import { ThemeSwitch } from "./theme-switch";

function renderSwitch() {
  render(
    <ThemeProvider>
      <ThemeSwitch />
    </ThemeProvider>,
  );
}

describe("ThemeSwitch", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.removeItem(themeStorageKey);
    document.documentElement.classList.remove("dark");
  });

  it("показывает три режима, системная включена по умолчанию", () => {
    renderSwitch();
    const group = screen.getByRole("group", { name: themeMessages.title });
    expect(group).toBeTruthy();
    expect(screen.getByRole("button", { name: themeMessages.light }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: themeMessages.dark }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: themeMessages.system }).getAttribute("aria-pressed")).toBe("true");
  });

  it("тёмная ставит класс dark и сохраняет выбор", () => {
    renderSwitch();
    fireEvent.click(screen.getByRole("button", { name: themeMessages.dark }));
    expect(screen.getByRole("button", { name: themeMessages.dark }).getAttribute("aria-pressed")).toBe("true");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem(themeStorageKey)).toBe("dark");
  });
});
