import { Link, useNavigate } from "@tanstack/react-router";
import {
  BadgePercentIcon,
  BanknoteIcon,
  ClockIcon,
  CreditCardIcon,
  CoinsIcon,
  DropletsIcon,
  FuelIcon,
  GaugeIcon,
  HandCoinsIcon,
  RouteIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { MoneyAmount } from "../../components/ui/belarusian-ruble";
import { Button } from "../../components/ui/button";
import { textLinkClassName } from "../../components/ui/type";
import { cn } from "../../lib/utils";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { shiftReportPhotoSlots } from "./field-errors";
import { shiftReportMessages } from "./messages";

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

function figure(value: number) {
  return shiftReportMessages.moneyAmount(value);
}

function money(value: number) {
  return (
    <MoneyAmount amount={shiftReportMessages.moneyAmount(value)} currency={shiftReportMessages.currency} />
  );
}

function YandexMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-5 items-center justify-center rounded-full bg-yandex font-sans text-[0.7rem] font-bold leading-none text-white",
        className,
      )}
      aria-hidden
    >
      Я
    </span>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  tone = "muted",
  prominent = false,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: "muted" | "plain";
  prominent?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-2xl px-3.5 py-3.5",
        tone === "plain" ? "bg-background" : "bg-muted",
        prominent ? "gap-4" : "gap-3",
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground",
            tone === "plain" ? "bg-muted" : "bg-background",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 font-sans text-sm font-medium leading-snug text-foreground">{label}</span>
      </div>
      <div
        className={cn(
          "font-sans font-semibold tracking-tight text-foreground tabular-nums",
          prominent ? "text-4xl" : "text-2xl",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="px-1 font-sans text-sm font-medium text-muted-foreground">{children}</h2>;
}

export function ShiftReportView({
  carId,
  reportId,
  api,
  carsApi,
}: {
  carId: string;
  reportId: string;
  api: ShiftReportApi;
  carsApi: Pick<CarsApi, "list">;
}) {
  const navigate = useNavigate();
  const [plate, setPlate] = useState<string | null>(null);
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

    return () => {
      active = false;
    };
  }, [carId, carsApi]);

  useEffect(() => {
    let active = true;
    const created: string[] = [];

    api
      .readById(reportId)
      .then(async (loaded) => {
        if (!active || !loaded || loaded.carId !== carId) {
          return;
        }

        setReport(loaded);
        const urls: string[] = [];
        for (const slot of shiftReportPhotoSlots) {
          const blob = await api.readPhoto(loaded.id, slot);
          if (!blob) {
            continue;
          }
          const url = URL.createObjectURL(blob);
          if (!active) {
            URL.revokeObjectURL(url);
            continue;
          }
          created.push(url);
          urls.push(url);
        }
        if (active) {
          setPhotoUrls(urls);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      for (const url of created) {
        URL.revokeObjectURL(url);
      }
    };
  }, [api, carId, reportId]);

  const visibleDate = report ? calendarDate(report.date) : null;

  if (!report) {
    return null;
  }

  const shiftLabel = report.shift === "day" ? shiftReportMessages.day : shiftReportMessages.night;
  const mileageForShift = report.mileageEnd - report.mileageStart;

  return (
    <div className="flex flex-col gap-6">
      <Link
        to={paths.carReports}
        params={{ carId }}
        className={`inline-flex min-h-touch items-center self-start ${textLinkClassName}`}
      >
        {shiftReportMessages.back}
      </Link>
      <div className="flex flex-col gap-1">
        {plate ? <p className="font-sans text-lg font-semibold tracking-tight text-foreground">{plate}</p> : null}
        <p className="font-sans text-sm text-muted-foreground">
          {visibleDate ? <span>{shiftReportMessages.dateLabel(visibleDate)}</span> : null}
          {visibleDate ? <span> · </span> : null}
          <span>{shiftLabel}</span>
        </p>
      </div>

      <section className="flex flex-col gap-2">
        <SectionLabel>{shiftReportMessages.onLine}</SectionLabel>
        <div className="grid grid-cols-2 gap-2">
          <StatTile label={shiftReportMessages.mileageStart} value={figure(report.mileageStart)} icon={GaugeIcon} />
          <StatTile label={shiftReportMessages.mileageEnd} value={figure(report.mileageEnd)} icon={GaugeIcon} />
          <StatTile label={shiftReportMessages.lineTime} value={figure(report.lineTime)} icon={ClockIcon} />
          <StatTile label={shiftReportMessages.wash} value={figure(report.wash)} icon={DropletsIcon} />
          <div className="col-span-2">
            <StatTile label={shiftReportMessages.fuel} value={money(report.fuel)} icon={FuelIcon} />
          </div>
          <div className="col-span-2">
            <StatTile
              label={shiftReportMessages.mileageForShift}
              value={figure(mileageForShift)}
              icon={RouteIcon}
              prominent
            />
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-3xl bg-yandex/10 p-2.5">
        <div className="flex items-center gap-2 px-1.5 pt-1">
          <YandexMark />
          <h2 className="font-sans text-sm font-semibold text-foreground">{shiftReportMessages.yandex}</h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <StatTile
            label={shiftReportMessages.cashless}
            value={money(report.cashless)}
            icon={CreditCardIcon}
            tone="plain"
          />
          <StatTile label={shiftReportMessages.cash} value={money(report.cash)} icon={BanknoteIcon} tone="plain" />
          <StatTile
            label={shiftReportMessages.discount}
            value={money(report.discount)}
            icon={BadgePercentIcon}
            tone="plain"
          />
          <StatTile label={shiftReportMessages.tip} value={money(report.tip)} icon={HandCoinsIcon} tone="plain" />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionLabel>{shiftReportMessages.cashSection}</SectionLabel>
        <div className="grid grid-cols-2 gap-2">
          <StatTile label={shiftReportMessages.cashStart} value={money(report.cashStart)} icon={WalletIcon} />
          <StatTile label={shiftReportMessages.cashEnd} value={money(report.cashEnd)} icon={WalletIcon} />
          {report.cashTips != null ? (
            <div className="col-span-2 flex flex-col gap-1">
              <StatTile
                label={shiftReportMessages.cashTips}
                value={money(report.cashTips)}
                icon={CoinsIcon}
              />
              <p className="px-1.5 font-sans text-sm leading-5 text-muted-foreground">{shiftReportMessages.cashTipsNote}</p>
            </div>
          ) : null}
        </div>
      </section>

      <StatTile label={shiftReportMessages.shiftTotal} value={money(report.shiftTotal)} icon={BanknoteIcon} prominent />

      {photoUrls.length > 0 ? (
        <div className="grid grid-cols-4 gap-2">
          {photoUrls.map((url) => (
            <img key={url} src={url} alt="" className="aspect-square w-full rounded-xl object-cover" />
          ))}
        </div>
      ) : null}

      {report.canEdit ? (
        <div className="flex flex-col gap-2">
          <Button asChild>
            <Link to={paths.shiftReportEdit} params={{ carId, reportId }}>
              {shiftReportMessages.edit}
            </Link>
          </Button>
          {confirmingDelete ? (
            <div className="flex flex-col gap-2">
              <p className="font-sans text-sm text-foreground">{shiftReportMessages.removeConfirm}</p>
              <Button
                type="button"
                variant="destructive"
                disabled={deleting}
                onClick={() => {
                  if (deleting) {
                    return;
                  }
                  setDeleting(true);
                  void api
                    .remove(report.id)
                    .then(() => {
                      void navigate({ to: paths.carReports, params: { carId } });
                    })
                    .catch(() => {
                      setDeleting(false);
                    });
                }}
              >
                {shiftReportMessages.removeConfirmAction}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={deleting}
                onClick={() => {
                  setConfirmingDelete(false);
                }}
              >
                {shiftReportMessages.cancel}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmingDelete(true);
              }}
            >
              {shiftReportMessages.remove}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
