import { cn } from "../../lib/utils";

export function BelarusianRubleIcon({ className }: { className?: string }) {
  return (
    <i className={cn("nbrb-icon", className)} aria-hidden>
      BYN
    </i>
  );
}

export function MoneyAmount({
  amount,
  currency,
  slot,
  className,
}: {
  amount: string;
  currency: string;
  slot?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap", className)}>
      <span
        className="inline-block text-right tabular-nums"
        style={slot ? { width: `${slot.length}ch` } : undefined}
      >
        {amount}
      </span>
      <BelarusianRubleIcon />
      <span className="sr-only">{currency}</span>
    </span>
  );
}
