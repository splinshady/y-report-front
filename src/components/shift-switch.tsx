import { cn } from "../lib/utils";
import { Switch } from "./ui/switch";

type ShiftValue = "day" | "night";

export function ShiftSwitch({
  value,
  onChange,
  dayLabel,
  nightLabel,
  invalid = false,
}: {
  value: ShiftValue;
  onChange: (shift: ShiftValue) => void;
  dayLabel: string;
  nightLabel: string;
  invalid?: boolean;
}) {
  const night = value === "night";

  return (
    <div className="flex min-h-touch items-center gap-3">
      <span
        className={cn(
          "font-sans text-body tracking-body",
          night ? "text-muted-foreground" : "font-medium text-foreground",
        )}
      >
        {dayLabel}
      </span>
      <Switch
        checked={night}
        aria-label={`${dayLabel} / ${nightLabel}`}
        aria-invalid={invalid || undefined}
        className={invalid ? "ring-2 ring-destructive" : undefined}
        onCheckedChange={(checked) => {
          onChange(checked ? "night" : "day");
        }}
      />
      <span
        className={cn(
          "font-sans text-body tracking-body",
          night ? "font-medium text-foreground" : "text-muted-foreground",
        )}
      >
        {nightLabel}
      </span>
    </div>
  );
}
