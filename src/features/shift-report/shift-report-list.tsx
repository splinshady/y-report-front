import { Link } from "@tanstack/react-router";
import { DropletsIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { AccountAvatar } from "../../components/ui/avatar";
import { Button } from "../../components/ui/button";
import { filledControlClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { shiftReportMessages } from "./messages";

const createLinkClassName =
  `inline-flex min-h-touch items-center justify-center rounded-md bg-primary px-5 font-sans text-body tracking-body text-primary-foreground ${filledControlClassName}`;

function calendarDate(value: string): Date | null {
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
        {reports.map((report) => {
          const date = calendarDate(report.date);
          if (!date) {
            return null;
          }

          return (
            <li
              key={report.id}
              className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-sm"
            >
              <AccountAvatar
                name={report.driver.name}
                image={report.driver.image}
                size="list"
                labelled={false}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-sans text-body font-medium tracking-body text-foreground">
                  {report.driver.name}
                </p>
                <p className="flex items-center gap-1.5 font-sans text-sm tracking-body text-muted-foreground">
                  {report.shift === "day" ? shiftReportMessages.day : shiftReportMessages.night}
                  {report.wash > 0 ? (
                    <DropletsIcon
                      className="size-4 shrink-0 text-foreground"
                      aria-label={shiftReportMessages.wash}
                    />
                  ) : null}
                </p>
              </div>
              <p className="shrink-0 font-sans text-body font-medium tabular-nums tracking-body text-foreground">
                {shiftReportMessages.shiftTotalPreview(report.shiftTotal)}
              </p>
              <Button asChild>
                <Link
                  to={paths.shiftReportView}
                  params={{ carId, reportId: report.id }}
                  aria-label={shiftReportMessages.openAria(date, report.shift)}
                >
                  {shiftReportMessages.open}
                </Link>
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
