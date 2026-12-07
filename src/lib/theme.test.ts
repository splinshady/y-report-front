import { afterEach, describe, expect, it } from "vitest";
import {
  applyResolvedTheme,
  isColorTheme,
  persistTheme,
  readStoredTheme,
  resolvedTheme,
  themeStorageKey,
} from "./theme";

describe("theme", () => {
  afterEach(() => {
    window.localStorage.removeItem(themeStorageKey);
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
  });

  it("принимает только светлую, тёмную и системную", () => {
    expect(isColorTheme("light")).toBe(true);
    expect(isColorTheme("dark")).toBe(true);
    expect(isColorTheme("system")).toBe(true);
    expect(isColorTheme("auto")).toBe(false);
  });

  it("без записи в хранилище выбирает системную", () => {
    expect(readStoredTheme()).toBe("system");
  });

  it("сохраняет выбор и ставит класс dark", () => {
    persistTheme("dark");
    expect(window.localStorage.getItem(themeStorageKey)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("светлая снимает dark", () => {
    persistTheme("dark");
    persistTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("системная смотрит prefers-color-scheme", () => {
    window.matchMedia = ((query: string) =>
      ({
        matches: query.includes("dark"),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
    expect(resolvedTheme("system")).toBe("dark");
  });

  it("пишет theme-color из токена фона", () => {
    const meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    document.head.append(meta);
    document.documentElement.style.setProperty("--background", "oklch(0.145 0 0)");
    applyResolvedTheme("dark");
    expect(meta.getAttribute("content")).toBe("oklch(0.145 0 0)");
    meta.remove();
  });
});
