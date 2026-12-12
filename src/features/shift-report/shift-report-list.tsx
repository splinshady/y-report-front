import { Link } from "@tanstack/react-router";
import { CarFrontIcon, DropletsIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AccountAvatar } from "../../components/ui/avatar";
import { ScrollArea } from "../../components/ui/scroll-area";
import { MoneyAmount } from "../../components/ui/belarusian-ruble";
import { pageGutterClassName } from "../../components/page-layout";
import { PageTitle } from "../../components/ui/type";
import { controlClassName, filledControlClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { ContributionMosaic } from "./contribution-mosaic";
import { DriverCharts } from "./driver-charts";
import { dayTotal, groupReportsByDate } from "./group-reports";
import { shiftReportMessages } from "./messages";
import { ShiftScene } from "./shift-scene";

const createLinkClassName =
  `inline-flex min-h-touch items-center justify-center rounded-md bg-primary px-5 font-sans text-body tracking-body text-primary-foreground ${filledControlClassName}`;

export const reportListPageSize = 8;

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
      className={`group relative isolate flex min-h-20 min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-xl px-2 py-1.5 ${report.shift === "day" ? "text-shift-day-ink" : "text-shift-night-ink"} ${controlClassName}`}
    >
      <ShiftScene shift={report.shift} />
      <AccountAvatar
        name={report.driver.name}
        image={report.driver.image}
        size="list"
        labelled={false}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-sans text-sm font-medium tracking-body">
          {report.driver.name}
        </p>
        <p
          className={`flex items-center gap-1 font-sans text-xs tracking-body ${report.shift === "day" ? "text-shift-day-ink-soft" : "text-shift-night-ink-soft"}`}
        >
          {report.shift === "day" ? shiftReportMessages.day : shiftReportMessages.night}
          {report.wash > 0 ? (
            <DropletsIcon className="size-3.5 shrink-0" aria-label={shiftReportMessages.wash} />
          ) : null}
        </p>
      </div>
      <MoneyAmount
        amount={shiftReportMessages.moneyAmount(report.shiftTotal)}
        currency={shiftReportMessages.currency}
        slot={shiftReportMessages.moneySlot}
        className="font-sans text-base font-semibold tracking-tight"
      />
    </Link>
  );
}

export function ShiftReportList({
  carId,
  api,
  carsApi,
  today = new Date(),
}: {
  carId: string;
  api: ShiftReportApi;
  carsApi: Pick<CarsApi, "list" | "readPhoto">;
  today?: Date;
}) {
  const [plate, setPlate] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const [visibleCount, setVisibleCount] = useState(reportListPageSize);
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const groups = useMemo(() => groupReportsByDate(reports), [reports]);
  const visibleGroups = groups.slice(0, visibleCount);

  useEffect(() => {
    setVisibleCount(reportListPageSize);
  }, [carId]);

  useEffect(() => {
    if (!viewport || visibleCount >= groups.length) {
      return;
    }

    let queued = false;
    function loadMore() {
      if (!viewport || queued || viewport.clientHeight === 0) {
        return;
      }
      const remaining = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
      if (remaining > 96) {
        return;
      }
      queued = true;
      setVisibleCount((current) => current + reportListPageSize);
    }

    loadMore();
    viewport.addEventListener("scroll", loadMore, { passive: true });
    return () => viewport.removeEventListener("scroll", loadMore);
  }, [viewport, visibleCount, groups.length]);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    carsApi
      .list()
      .then(async (cars) => {
        if (!active) {
          return;
        }
        const car = cars.find((item) => item.id === carId);
        setPlate(car?.plate ?? null);
        if (!car?.hasPhoto) {
          setPhotoUrl(null);
          return;
        }
        const blob = await carsApi.readPhoto(car.id);
        if (!blob || !active) {
          return;
        }
        created = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(created);
          created = null;
          return;
        }
        setPhotoUrl(created);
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
      if (created) {
        URL.revokeObjectURL(created);
      }
    };
  }, [api, carId, carsApi]);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden">
      <div className={`mx-auto flex w-full min-w-0 max-w-screen-xl shrink-0 items-center justify-between gap-3 pt-4 ${pageGutterClassName}`}>
        <div className="flex min-w-0 items-center gap-3">
          {plate ? (
            <>
              <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center">
                    <CarFrontIcon className="size-5 text-muted-foreground/70" aria-hidden />
                  </span>
                )}
              </span>
              <PageTitle className="truncate">{shiftReportMessages.titleForCar(plate)}</PageTitle>
            </>
          ) : null}
        </div>
        <Link
          to={paths.shiftReportCreate}
          params={{ carId }}
          className={`shrink-0 whitespace-nowrap ${createLinkClassName}`}
        >
          {shiftReportMessages.create}
        </Link>
      </div>
      <ScrollArea viewportRef={setViewport} className="h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden">
        <div className={`mx-auto flex w-full min-w-0 max-w-screen-xl flex-col gap-4 pb-4 ${pageGutterClassName}`}>
        <ContributionMosaic reports={reports} today={today} />
        <DriverCharts reports={reports} today={today} />
        <ul aria-label={shiftReportMessages.reportList} className="flex shrink-0 flex-col gap-3">
          {visibleGroups.map((group) => {
            const shifts = [group.day, group.night].filter((item): item is ShiftReport => item != null);

            return (
              <li
                key={group.dateKey}
                className="flex min-h-16 shrink-0 items-stretch gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm"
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
      </ScrollArea>
    </div>
  );
}
