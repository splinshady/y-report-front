export const themeStorageKey = "y-report-theme";

export const colorThemes = ["light", "dark", "system"] as const;

export type ColorTheme = (typeof colorThemes)[number];

export type ResolvedColorTheme = "light" | "dark";

export function isColorTheme(value: string | null): value is ColorTheme {
  return value === "light" || value === "dark" || value === "system";
}

export function readStoredTheme(): ColorTheme {
  const stored = window.localStorage.getItem(themeStorageKey);
  return isColorTheme(stored) ? stored : "system";
}

export function prefersColorSchemeDark(): boolean {
  return (
    typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

export function resolvedTheme(theme: ColorTheme): ResolvedColorTheme {
  if (theme !== "system") {
    return theme;
  }

  return prefersColorSchemeDark() ? "dark" : "light";
}

export function applyResolvedTheme(resolved: ResolvedColorTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const background = getComputedStyle(root).getPropertyValue("--background").trim();
    if (background.length > 0) {
      meta.setAttribute("content", background);
    }
  }
}

export function persistTheme(theme: ColorTheme) {
  window.localStorage.setItem(themeStorageKey, theme);
  applyResolvedTheme(resolvedTheme(theme));
}
