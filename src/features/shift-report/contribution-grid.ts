import { type ShiftReport } from "./api";
import { shiftReportDateKey } from "./field-errors";
import { dayTotal, groupReportsByDate } from "./group-reports";

export type ShiftHeat = "empty" | "pale" | "soft" | "mid" | "vivid" | "gold";

export type ContributionCell = {
  dateKey: string;
  date: Date;
  total: number | null;
  heat: ShiftHeat;
};

const weeksInGrid = 53;

export function shiftHeat(total: number | null): ShiftHeat {
  if (total == null) {
    return "empty";
  }
  if (total <= 600) {
    return "pale";
  }
  if (total <= 800) {
    return "soft";
  }
  if (total <= 1000) {
    return "mid";
  }
  if (total < 1400) {
    return "vivid";
  }
  return "gold";
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function mondayOffset(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function contributionWeeks(reports: readonly ShiftReport[], today: Date): ContributionCell[][] {
  const totals = new Map<string, number>();
  for (const group of groupReportsByDate(reports)) {
    if (group.day == null && group.night == null) {
      continue;
    }
    totals.set(group.dateKey, dayTotal(group));
  }

  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const weekEnd = addDays(end, 6 - mondayOffset(end));
  const weekStart = addDays(weekEnd, -(weeksInGrid * 7 - 1));
  const weeks: ContributionCell[][] = [];

  for (let week = 0; week < weeksInGrid; week += 1) {
    const column: ContributionCell[] = [];
    for (let day = 0; day < 7; day += 1) {
      const date = addDays(weekStart, week * 7 + day);
      const dateKey = shiftReportDateKey(date);
      const total = totals.has(dateKey) ? (totals.get(dateKey) ?? null) : null;
      column.push({ dateKey, date, total, heat: shiftHeat(total) });
    }
    weeks.push(column);
  }

  return weeks;
}
