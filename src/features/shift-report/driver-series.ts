import { type ShiftReport } from "./api";
import { shiftReportDateKey } from "./field-errors";
import { calendarDate } from "./group-reports";

export const chartPeriods = ["week", "month", "year", "all"] as const;

export type ChartPeriod = (typeof chartPeriods)[number];

export type DriverMetric = "earnings" | "mileage";

export type DriverPoint = {
  dateKey: string;
  date: Date;
  value: number;
};

export type DriverSeries = {
  driver: string;
  points: DriverPoint[];
};

export function shiftMileage(report: Pick<ShiftReport, "mileageStart" | "mileageEnd">): number {
  return Math.max(0, report.mileageEnd - report.mileageStart);
}

export function chartPeriodStart(today: Date, period: ChartPeriod): string | null {
  if (period === "all") {
    return null;
  }

  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (period === "week") {
    const weekday = start.getDay();
    const fromMonday = weekday === 0 ? 6 : weekday - 1;
    start.setDate(start.getDate() - fromMonday);
  } else if (period === "month") {
    start.setDate(1);
  } else {
    start.setMonth(0, 1);
  }

  return shiftReportDateKey(start);
}

export function chartDomain(
  today: Date,
  period: ChartPeriod,
  series: readonly DriverSeries[],
): { start: string; end: string } | null {
  if (period !== "all") {
    const start = chartPeriodStart(today, period);
    if (!start) {
      return null;
    }
    return { start, end: shiftReportDateKey(today) };
  }

  const keys = series.flatMap((item) => item.points.map((point) => point.dateKey)).sort();
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (!first || !last) {
    return null;
  }
  return { start: first, end: last };
}

export function daysBetweenKeys(start: string, end: string): number {
  const from = calendarDate(start);
  const to = calendarDate(end);
  if (!from || !to) {
    return 0;
  }
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export function driverSeries(
  reports: readonly ShiftReport[],
  today: Date,
  period: ChartPeriod,
  metric: DriverMetric,
): DriverSeries[] {
  const start = chartPeriodStart(today, period);
  const end = period === "all" ? null : shiftReportDateKey(today);
  const byDriver = new Map<string, Map<string, { date: Date; earnings: number; mileage: number }>>();

  for (const report of reports) {
    const date = calendarDate(report.date);
    if (!date) {
      continue;
    }
    if (start != null && report.date < start) {
      continue;
    }
    if (end != null && report.date > end) {
      continue;
    }

    const days = byDriver.get(report.driver.name) ?? new Map();
    const bucket = days.get(report.date) ?? { date, earnings: 0, mileage: 0 };
    bucket.earnings += report.shiftTotal;
    bucket.mileage += shiftMileage(report);
    days.set(report.date, bucket);
    byDriver.set(report.driver.name, days);
  }

  return [...byDriver.entries()]
    .sort(([left], [right]) => left.localeCompare(right, "ru"))
    .map(([driver, days]) => ({
      driver,
      points: [...days.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([dateKey, bucket]) => ({
          dateKey,
          date: bucket.date,
          value: metric === "earnings" ? bucket.earnings : bucket.mileage,
        })),
    }));
}
