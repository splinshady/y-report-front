const totalKeys = ["cashless", "cash", "discount", "tip"] as const;

type ShiftTotalKey = (typeof totalKeys)[number];

function addend(value: string): number {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatShiftReportTotal(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }

  const text = value.toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
  return text === "-0" ? "0" : text;
}

export function shiftReportTotal(values: Record<ShiftTotalKey, string>): number {
  const raw = totalKeys.reduce((sum, key) => sum + addend(values[key]), 0);
  return Number(formatShiftReportTotal(raw));
}

export function shiftReportCashEnd(values: { cashStart: string; cash: string; wash: string }): number {
  const raw = addend(values.cashStart) + addend(values.cash) - addend(values.wash);
  return Number(formatShiftReportTotal(raw));
}
