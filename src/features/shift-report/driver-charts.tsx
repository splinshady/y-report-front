import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type DotItemDotProps } from "recharts";
import { controlClassName } from "../../lib/interactive";
import { type ShiftReport } from "./api";
import {
  chartDomain,
  chartPeriods,
  daysBetweenKeys,
  driverSeries,
  type ChartPeriod,
  type DriverSeries,
} from "./driver-series";
import { shiftReportDateKey } from "./field-errors";
import { calendarDate } from "./group-reports";
import { shiftReportMessages } from "./messages";

const seriesColor = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function periodLabel(period: ChartPeriod): string {
  if (period === "week") {
    return shiftReportMessages.periodWeek;
  }
  if (period === "month") {
    return shiftReportMessages.periodMonth;
  }
  if (period === "year") {
    return shiftReportMessages.periodYear;
  }
  return shiftReportMessages.periodAll;
}

function addDays(dateKey: string, days: number): string {
  const date = calendarDate(dateKey);
  if (!date) {
    return dateKey;
  }
  return shiftReportDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

function chartRows(series: readonly DriverSeries[], domain: { start: string; end: string } | null) {
  if (!domain) {
    return [];
  }
  const values = new Map(
    series.map((item) => [item.driver, new Map(item.points.map((point) => [point.dateKey, point.value]))]),
  );
  const span = Math.max(0, daysBetweenKeys(domain.start, domain.end));
  const rows: Array<Record<string, string | number | null>> = [];
  for (let offset = 0; offset <= span; offset += 1) {
    const dateKey = addDays(domain.start, offset);
    const row: Record<string, string | number | null> = { dateKey };
    for (const item of series) {
      row[item.driver] = values.get(item.driver)?.get(dateKey) ?? null;
    }
    rows.push(row);
  }
  return rows;
}

function SeriesDot({ cx, cy, value, payload, dataKey, stroke }: DotItemDotProps) {
  const dateKey = payload && typeof payload === "object" && "dateKey" in payload ? payload.dateKey : null;
  if (cx == null || cy == null || typeof value !== "number" || typeof dateKey !== "string" || typeof dataKey !== "string") {
    return <g />;
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={2}
      fill={stroke}
      data-driver={dataKey}
      data-date={dateKey}
      data-value={value}
    />
  );
}

function DriverChart({ title, series, today, period }: { title: string; series: readonly DriverSeries[]; today: Date; period: ChartPeriod }) {
  const domain = chartDomain(today, period, series);
  const rows = useMemo(() => chartRows(series, domain), [series, domain]);
  const ticks = domain ? compactTicks(domain.start, domain.end) : [];

  return (
    <figure className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-2 shadow-sm" aria-label={title}>
      <figcaption className="truncate font-sans text-xs font-semibold text-foreground">{title}</figcaption>
      <div className="h-28 w-full">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 160, height: 112 }}>
          <LineChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="dateKey"
              ticks={ticks}
              tickFormatter={(value: string) => {
                const date = calendarDate(value);
                return date ? `${shiftReportMessages.dateDay(date)} ${shiftReportMessages.dateMonthShort(date)}` : value;
              }}
              tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              interval={0}
            />
            <YAxis
              width={28}
              tickFormatter={(value: number) => shiftReportMessages.chartAxis(value)}
              tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
              axisLine={false}
              tickLine={false}
              domain={[0, "auto"]}
            />
            <Tooltip
              formatter={(value, name) => [
                shiftReportMessages.chartAxis(typeof value === "number" ? value : Number(value)),
                String(name),
              ]}
              labelFormatter={(label) => {
                const date = calendarDate(String(label));
                return date ? shiftReportMessages.dateLabel(date) : String(label);
              }}
            />
            <Legend iconType="circle" iconSize={6} wrapperStyle={{ fontSize: 10, lineHeight: "14px" }} />
            {series.map((item, index) => (
              <Line
                key={item.driver}
                type="monotone"
                dataKey={item.driver}
                stroke={seriesColor[index % seriesColor.length]}
                strokeWidth={1.5}
                dot={SeriesDot}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function compactTicks(start: string, end: string): string[] {
  const span = daysBetweenKeys(start, end);
  if (span <= 0) {
    return [start];
  }
  const steps = span <= 7 ? Math.min(span, 2) : 2;
  const keys: string[] = [];
  for (let index = 0; index <= steps; index += 1) {
    keys.push(addDays(start, Math.round((span * index) / steps)));
  }
  return [...new Set(keys)];
}

export function DriverCharts({ reports, today }: { reports: readonly ShiftReport[]; today: Date }) {
  const [period, setPeriod] = useState<ChartPeriod>("all");
  const earnings = useMemo(() => driverSeries(reports, today, period, "earnings"), [reports, today, period]);
  const mileage = useMemo(() => driverSeries(reports, today, period, "mileage"), [reports, today, period]);

  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div role="group" aria-label={shiftReportMessages.chartPeriod} className="grid grid-cols-4 gap-1">
        {chartPeriods.map((value) => {
          const pressed = value === period;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={pressed}
              onClick={() => setPeriod(value)}
              className={`inline-flex min-h-touch items-center justify-center rounded-md px-1 font-sans text-xs ${pressed ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"} ${controlClassName}`}
            >
              {periodLabel(value)}
            </button>
          );
        })}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <DriverChart title={shiftReportMessages.earningsChart} series={earnings} today={today} period={period} />
        <DriverChart title={shiftReportMessages.mileageChart} series={mileage} today={today} period={period} />
      </div>
    </div>
  );
}
