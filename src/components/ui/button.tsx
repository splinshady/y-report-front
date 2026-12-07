import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";
import { Button as ShadcnButton } from "./shadcn-button";

export function Button({ className, ...props }: ComponentProps<typeof ShadcnButton>) {
  return <ShadcnButton className={cn("min-h-touch", className)} {...props} />;
}
