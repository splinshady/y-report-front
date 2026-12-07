import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export function SurfaceCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-card px-6 py-8 text-card-foreground shadow-sm",
        className,
      )}
    >
      {children}
    </section>
  );
}
