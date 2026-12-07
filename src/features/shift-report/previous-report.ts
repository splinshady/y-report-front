import { type ShiftReportShift } from "./api";
import { calendarDate } from "./group-reports";

function slotRank(date: string, shift: ShiftReportShift): number | null {
  const parsed = calendarDate(date);
  if (!parsed) {
    return null;
  }

  return Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()) * 2 + (shift === "night" ? 1 : 0);
}

export function previousShiftReport<T extends { date: string; shift: ShiftReportShift }>(
  reports: readonly T[],
  date: string,
  shift: ShiftReportShift,
): T | null {
  const selected = slotRank(date, shift);
  if (selected == null) {
    return null;
  }

  let best: T | null = null;
  let bestRank = -1;
  for (const report of reports) {
    const rank = slotRank(report.date, report.shift);
    if (rank == null || rank >= selected || rank <= bestRank) {
      continue;
    }

    best = report;
    bestRank = rank;
  }

  return best;
}
