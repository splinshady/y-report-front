import { type ShiftReport } from "./api";

export type DateReportGroup = {
  dateKey: string;
  date: Date;
  day: ShiftReport | null;
  night: ShiftReport | null;
};

export function calendarDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  return date;
}

export function groupReportsByDate(reports: readonly ShiftReport[]): DateReportGroup[] {
  const byDate = new Map<string, DateReportGroup>();

  for (const report of reports) {
    const date = calendarDate(report.date);
    if (!date) {
      continue;
    }

    const current = byDate.get(report.date) ?? {
      dateKey: report.date,
      date,
      day: null,
      night: null,
    };
    current[report.shift] = report;
    byDate.set(report.date, current);
  }

  return [...byDate.values()].sort((left, right) => right.dateKey.localeCompare(left.dateKey));
}

export function dayTotal(group: DateReportGroup): number {
  return (group.day?.shiftTotal ?? 0) + (group.night?.shiftTotal ?? 0);
}
