import { Link } from "@tanstack/react-router";
import { DropletsIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AccountAvatar } from "../../components/ui/avatar";
import { MoneyAmount } from "../../components/ui/belarusian-ruble";
import { controlClassName, filledControlClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { dayTotal, groupReportsByDate } from "./group-reports";
import { shiftReportMessages } from "./messages";

const createLinkClassName =
  `inline-flex min-h-touch items-center justify-center rounded-md bg-primary px-5 font-sans text-body tracking-body text-primary-foreground ${filledControlClassName}`;

function ShiftReportCard({
  carId,
  report,
  date,
}: {
  carId: string;
  report: ShiftReport;
  date: Date;
}) {
  return (
    <Link
      to={paths.shiftReportView}
      params={{ carId, reportId: report.id }}
      aria-label={shiftReportMessages.openAria(date, report.shift)}
      className={`flex min-h-16 min-w-0 flex-1 items-center gap-1.5 rounded-xl bg-muted/70 px-2 py-1.5 hover:bg-accent/70 active:bg-accent ${controlClassName}`}
    >
      <AccountAvatar
        name={report.driver.name}
        image={report.driver.image}
        size="menu"
        labelled={false}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-sans text-sm font-medium tracking-body text-foreground">
          {report.driver.name}
        </p>
        <p className="flex items-center gap-1 font-sans text-xs tracking-body text-muted-foreground">
          {report.shift === "day" ? shiftReportMessages.day : shiftReportMessages.night}
          {report.wash > 0 ? (
            <DropletsIcon
              className="size-3.5 shrink-0 text-foreground"
              aria-label={shiftReportMessages.wash}
            />
          ) : null}
        </p>
      </div>
      <MoneyAmount
        amount={shiftReportMessages.moneyAmount(report.shiftTotal)}
        currency={shiftReportMessages.currency}
        slot={shiftReportMessages.moneySlot}
        className="font-sans text-base font-semibold tracking-tight text-foreground"
      />
    </Link>
  );
}

export function ShiftReportList({
  carId,
  api,
  carsApi,
}: {
  carId: string;
  api: ShiftReportApi;
  carsApi: Pick<CarsApi, "list">;
}) {
  const [plate, setPlate] = useState<string | null>(null);
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const groups = useMemo(() => groupReportsByDate(reports), [reports]);

  useEffect(() => {
    let active = true;
    carsApi
      .list()
      .then((cars) => {
        if (!active) {
          return;
        }
        setPlate(cars.find((car) => car.id === carId)?.plate ?? null);
      })
      .catch(() => undefined);

    api
      .list(carId)
      .then((loaded) => {
        if (active) {
          setReports(loaded);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api, carId, carsApi]);

  return (
    <div className="flex flex-col gap-4">
      {plate ? <p className="font-sans text-body tracking-body text-foreground">{plate}</p> : null}
      <Link to={paths.shiftReportCreate} params={{ carId }} className={createLinkClassName}>
        {shiftReportMessages.create}
      </Link>
      <ul className="flex flex-col gap-3">
        {groups.map((group) => {
          const shifts = [group.day, group.night].filter((item): item is ShiftReport => item != null);

          return (
            <li
              key={group.dateKey}
              className="flex min-h-16 items-stretch gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm"
            >
              <div className="flex shrink-0 items-center gap-3 px-1">
                <div className="flex w-9 flex-col items-center justify-center">
                  <span className="font-sans text-2xl font-semibold tabular-nums leading-none tracking-tight text-foreground">
                    {shiftReportMessages.dateDay(group.date)}
                  </span>
                  <span className="mt-0.5 font-sans text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {shiftReportMessages.dateMonthShort(group.date)}
                  </span>
                </div>
                <p aria-label={shiftReportMessages.dayTotalAria(group.date, dayTotal(group))}>
                  <MoneyAmount
                    amount={shiftReportMessages.moneyAmount(dayTotal(group))}
                    currency={shiftReportMessages.currency}
                    slot={shiftReportMessages.moneySlot}
                    className="font-sans text-lg font-semibold tracking-tight text-foreground"
                  />
                </p>
              </div>
              <div className="flex min-w-0 flex-1 gap-2">
                {shifts.map((report) => (
                  <ShiftReportCard key={report.id} carId={carId} report={report} date={group.date} />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
