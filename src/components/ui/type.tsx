import type { ReactNode } from "react";

export function DisplayTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-sans text-display font-semibold tracking-display text-foreground">{children}</h1>
  );
}

export function PageTitle({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={`font-sans text-title font-semibold tracking-title text-foreground ${className}`}>
      {children}
    </h1>
  );
}

export const textLinkClassName =
  "cursor-pointer font-sans text-body tracking-body text-primary underline-offset-4 transition-colors duration-150 ease-out hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
