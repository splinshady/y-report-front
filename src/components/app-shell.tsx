import type { ReactNode } from "react";
import { ThemeProvider } from "./theme-provider";

export const appShellClassName =
  "flex h-dvh min-h-dvh flex-col overflow-hidden bg-background font-sans text-body tracking-body text-foreground antialiased";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <div className={appShellClassName}>{children}</div>
    </ThemeProvider>
  );
}
