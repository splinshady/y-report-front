import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

export function FieldLabel({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("font-sans text-sm leading-none font-medium text-foreground", className)}
      {...props}
    />
  );
}
