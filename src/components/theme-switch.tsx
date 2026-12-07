import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { colorThemes, type ColorTheme } from "../lib/theme";
import { themeMessages } from "../messages/theme";
import { cn } from "../lib/utils";
import { useTheme } from "./theme-provider";

const themeIcons = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
} as const;

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label={themeMessages.title}
      className={cn("flex min-w-0 items-center gap-1", compact ? "shrink-0" : "flex-wrap")}
    >
      {colorThemes.map((value) => {
        const Icon = themeIcons[value];
        const pressed = theme === value;
        const label = themeMessages[value];
        return (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={pressed}
            onClick={() => setTheme(value as ColorTheme)}
            className={cn(
              "inline-flex min-h-touch items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors",
              "cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              pressed
                ? "bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              compact ? "min-w-touch px-2" : "px-3",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {compact ? null : label}
          </button>
        );
      })}
    </div>
  );
}
