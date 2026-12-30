import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ShiftSwitch } from "../../components/shift-switch";
import { Button } from "../../components/ui/button";
import { FieldLabel } from "../../components/ui/field-label";
import { Input } from "../../components/ui/input";
import { PageTitle } from "../../components/ui/type";
import { cn } from "../../lib/utils";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import {
  ShiftReportRequestError,
  type ShiftReport,
  type ShiftReportApi,
  type ShiftReportPhotoFile,
  type ShiftReportShift,
} from "./api";
import {
  acceptShiftReportNumber,
  firstShiftReportField,
  shiftReportDateKey,
  shiftReportFieldErrors,
  shiftReportPhotoKeys,
  shiftReportPhotoMax,
  type ShiftReportEntryKey,
  type ShiftReportField,
  type ShiftReportFieldCode,
  type ShiftReportFieldErrors,
  type ShiftReportFormError,
  type ShiftReportNumberKey,
} from "./field-errors";
import { shiftReportMessages } from "./messages";
import { previousShiftReport } from "./previous-report";
import {
  clearShiftReportDraft,
  fileFromPhotoDraft,
  photoDraft,
  readShiftReportDraft,
  writeShiftReportDraft,
} from "./report-draft";
import { formatShiftReportTotal, shiftReportCashEnd, shiftReportTotal } from "./shift-total";

const lineFields = ["mileageStart", "mileageEnd", "lineTime", "wash", "fuel"] as const satisfies readonly ShiftReportEntryKey[];
const yandexFields = ["cashless", "cash", "discount", "tip"] as const satisfies readonly ShiftReportEntryKey[];
const cashFields = ["cashStart", "cashEnd"] as const satisfies readonly ShiftReportEntryKey[];
const cashEndInputs = ["cashStart", "cash", "wash"] as const satisfies readonly ShiftReportEntryKey[];

const emptyNumbers: Record<ShiftReportEntryKey, string> = {
  mileageStart: "0",
  mileageEnd: "0",
  cashless: "0",
  cash: "0",
  discount: "0",
  tip: "0",
  wash: "0",
  lineTime: "0",
  cashStart: "0",
  cashEnd: "0",
  fuel: "0",
  cashTips: "",
};

const emptyEntered: Record<ShiftReportNumberKey, boolean> = {
  mileageStart: false,
  mileageEnd: false,
  cashless: false,
  cash: false,
  discount: false,
  tip: false,
  wash: false,
  lineTime: false,
  cashStart: false,
  cashEnd: false,
  fuel: false,
  cashTips: false,
  shiftTotal: false,
};

function NumberInput(props: ComponentProps<typeof Input>) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const blockWheel = (event: WheelEvent) => {
      if (document.activeElement === element) {
        event.preventDefault();
      }
    };
    element.addEventListener("wheel", blockWheel, { passive: false });
    return () => element.removeEventListener("wheel", blockWheel);
  }, []);
  return <Input ref={ref} {...props} />;
}

function totalText(manual: string | null, values: Record<ShiftReportEntryKey, string>) {
  return manual ?? formatShiftReportTotal(shiftReportTotal(values));
}

function cashEndText(manual: string | null, values: Record<ShiftReportEntryKey, string>) {
  return manual ?? formatShiftReportTotal(shiftReportCashEnd(values));
}

function withTotalError(fields: ShiftReportFieldErrors, value: string): ShiftReportFieldErrors {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { ...fields, shiftTotal: "required" };
  }
  if (!Number.isFinite(Number(trimmed))) {
    return { ...fields, shiftTotal: "number" };
  }
  return fields;
}

function FieldErrorLine({ id, code }: { id: string; code: ShiftReportFieldCode | null }) {
  return (
    <p
      id={id}
      data-field-error=""
      aria-hidden={code == null || undefined}
      className={cn("min-h-5 font-sans text-sm leading-5 text-destructive", code == null && "invisible")}
    >
      {code ? shiftReportMessages.fieldError[code] : "\u00a0"}
    </p>
  );
}

const untouchedStart = { mileageStart: false, cashStart: false };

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

function parsedNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

async function readPhotoFile(file: File): Promise<ShiftReportPhotoFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return { contentType: file.type, data: btoa(binary) };
}

function controlClass(invalid: boolean) {
  return invalid ? "border-destructive" : undefined;
}

function fieldId(field: ShiftReportField) {
  return `shift-report-${field}`;
}

function focusField(field: ShiftReportField) {
  document.getElementById(fieldId(field))?.focus();
}

function withoutField(fields: ShiftReportFieldErrors, field: ShiftReportField): ShiftReportFieldErrors {
  const next = { ...fields };
  delete next[field];
  return next;
}

function SectionLabel({ children }: { children: string }) {
  return <h2 className="px-1 font-sans text-sm font-medium text-muted-foreground">{children}</h2>;
}

function YandexMark() {
  return (
    <span
      className="inline-flex size-5 items-center justify-center rounded-full bg-yandex font-sans text-[0.7rem] font-bold leading-none text-white"
      aria-hidden
    >
      Я
    </span>
  );
}

function ReportPhoto({
  file,
  invalid,
  onRemove,
}: {
  file: File;
  invalid: boolean;
  onRemove: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
    };
  }, [file]);

  return (
    <div
      className={cn(
        "relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted",
        invalid && "ring-2 ring-destructive",
      )}
    >
      {url ? <img src={url} alt={file.name} className="size-full object-cover" /> : null}
      <button
        type="button"
        aria-label={shiftReportMessages.removePhoto(file.name)}
        className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground"
        onClick={onRemove}
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function ShiftReportPage({
  carId,
  today,
  api,
  carsApi,
  onCreated,
}: {
  carId: string;
  today: Date;
  api: ShiftReportApi;
  carsApi: Pick<CarsApi, "list">;
  onCreated?: (reportId: string) => void;
}) {
  const [plate, setPlate] = useState("");
  const [storedDraft] = useState(() => readShiftReportDraft(carId));
  const [date, setDate] = useState(() => storedDraft?.date ?? shiftReportDateKey(today));
  const [shift, setShift] = useState<ShiftReportShift>(() => storedDraft?.shift ?? "day");
  const [numbers, setNumbers] = useState(() => storedDraft?.numbers ?? emptyNumbers);
  const [manualTotal, setManualTotal] = useState<string | null>(() => storedDraft?.shiftTotal ?? null);
  const [manualCashEnd, setManualCashEnd] = useState<string | null>(() => storedDraft?.manualCashEnd ?? null);
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const [touchedStart, setTouchedStart] = useState(() => storedDraft?.touchedStart ?? untouchedStart);
  const [entered, setEntered] = useState(() => storedDraft?.entered ?? emptyEntered);
  const [photoFiles, setPhotoFiles] = useState<File[]>(() =>
    (storedDraft?.photos ?? []).slice(0, shiftReportPhotoMax).map((photo) => fileFromPhotoDraft(photo)),
  );
  const [attempted, setAttempted] = useState(false);
  const [clientErrors, setClientErrors] = useState<ShiftReportFieldErrors>({});
  const [serverErrors, setServerErrors] = useState<ShiftReportFieldErrors>({});
  const [formError, setFormError] = useState<ShiftReportFormError | null>(null);
  const [saving, setSaving] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const visibleDate = calendarDate(date);
  const shownTotal = totalText(manualTotal, numbers);
  const shownCashEnd = cashEndText(manualCashEnd, numbers);
  const shownErrors: ShiftReportFieldErrors = attempted ? { ...clientErrors, ...serverErrors } : serverErrors;
  const shiftRejected = formError === "shift" || formError === "duplicate";

  useEffect(() => {
    let active = true;
    void carsApi
      .list()
      .then((cars) => {
        if (active) {
          setPlate(cars.find((car) => car.id === carId)?.plate ?? "");
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [carId, carsApi]);

  useEffect(() => {
    let active = true;
    setReports([]);
    void api
      .list(carId)
      .then((list) => {
        if (active) {
          setReports(list.filter((report) => report.carId === carId));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api, carId]);

  useEffect(() => {
    const previous = previousShiftReport(reports, date, shift);
    let cashStartChanged = false;
    setNumbers((current) => {
      const mileageStart = touchedStart.mileageStart
        ? current.mileageStart
        : previous
          ? String(previous.mileageEnd)
          : "0";
      const cashStart = touchedStart.cashStart
        ? current.cashStart
        : previous
          ? String(previous.cashEnd)
          : "0";
      if (mileageStart === current.mileageStart && cashStart === current.cashStart) {
        return current;
      }
      cashStartChanged = cashStart !== current.cashStart;

      return { ...current, mileageStart, cashStart };
    });
    if (cashStartChanged) {
      setManualCashEnd(null);
    }
  }, [date, reports, shift, touchedStart]);

  useEffect(() => {
    let active = true;
    const fields = { date, shift, numbers, touchedStart, entered, shiftTotal: manualTotal, manualCashEnd };
    const saved = readShiftReportDraft(carId);
    writeShiftReportDraft(carId, { ...fields, photos: saved?.photos ?? [] });
    void Promise.all(photoFiles.map((file) => photoDraft(file))).then((photos) => {
      if (!active) {
        return;
      }
      writeShiftReportDraft(carId, { ...fields, photos });
    });
    return () => {
      active = false;
    };
  }, [carId, date, shift, numbers, touchedStart, entered, photoFiles, manualTotal, manualCashEnd]);

  function errorsFor(
    nextDate: string,
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
    nextTotal: string,
    nextCashEnd: string,
  ) {
    return withTotalError(
      shiftReportFieldErrors({
        date: nextDate,
        numbers: { ...nextNumbers, cashEnd: nextCashEnd },
        photos: nextPhotos,
      }),
      nextTotal,
    );
  }

  function publishClientErrors(
    nextDate: string,
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
    nextTotal: string,
    nextCashEnd: string,
  ) {
    if (!attempted) {
      return;
    }
    setClientErrors(errorsFor(nextDate, nextNumbers, nextPhotos, nextTotal, nextCashEnd));
  }

  async function submitCreate() {
    if (saving) {
      return;
    }

    const nextErrors = errorsFor(date, numbers, photoFiles, shownTotal, shownCashEnd);
    setAttempted(true);
    setClientErrors(nextErrors);
    setServerErrors({});
    setFormError(null);
    const firstInvalid = firstShiftReportField(nextErrors);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }

    const mileageStart = parsedNumber(numbers.mileageStart);
    const mileageEnd = parsedNumber(numbers.mileageEnd);
    const cashless = parsedNumber(numbers.cashless);
    const cash = parsedNumber(numbers.cash);
    const discount = parsedNumber(numbers.discount);
    const tip = parsedNumber(numbers.tip);
    const wash = parsedNumber(numbers.wash);
    const lineTime = parsedNumber(numbers.lineTime);
    const cashStart = parsedNumber(numbers.cashStart);
    const cashEnd = parsedNumber(shownCashEnd);
    const fuel = parsedNumber(numbers.fuel) ?? 0;
    const cashTips = parsedNumber(numbers.cashTips);
    const shiftTotal = parsedNumber(shownTotal);
    if (
      mileageStart == null ||
      mileageEnd == null ||
      cashless == null ||
      cash == null ||
      discount == null ||
      tip == null ||
      wash == null ||
      lineTime == null ||
      cashStart == null ||
      cashEnd == null ||
      shiftTotal == null
    ) {
      return;
    }

    setSaving(true);
    try {
      const created = await api.create({
        carId,
        date,
        shift,
        mileageStart,
        mileageEnd,
        cashless,
        cash,
        discount,
        tip,
        wash,
        lineTime,
        cashStart,
        cashEnd,
        fuel,
        cashTips,
        shiftTotal,
        photos: await Promise.all(photoFiles.map((file) => readPhotoFile(file))),
      });
      clearShiftReportDraft(carId);
      onCreated?.(created.id);
    } catch (error) {
      if (error instanceof ShiftReportRequestError) {
        setServerErrors(error.fields);
        setFormError(error.form);
        const serverField = firstShiftReportField(error.fields);
        if (serverField) {
          focusField(serverField);
        } else if (error.form) {
          focusField("date");
        }
        return;
      }
      setFormError("save");
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    const previous = previousShiftReport(reports, date, shift);
    setNumbers({
      ...emptyNumbers,
      mileageStart: previous ? String(previous.mileageEnd) : "0",
      cashStart: previous ? String(previous.cashEnd) : "0",
    });
    setManualTotal(null);
    setManualCashEnd(null);
    setTouchedStart({ mileageStart: false, cashStart: false });
    setEntered(emptyEntered);
    setPhotoFiles([]);
    setAttempted(false);
    setClientErrors({});
    setServerErrors({});
    setFormError(null);
    clearShiftReportDraft(carId);
  }

  function numberError(key: ShiftReportEntryKey): ShiftReportFieldCode | null {
    return shownErrors[key] ?? null;
  }

  const photoError = shiftReportPhotoKeys
    .map((key) => shownErrors[key])
    .find((code) => code != null);
  const emptyPhotoKey = photoFiles.length < shiftReportPhotoMax ? (shiftReportPhotoKeys[photoFiles.length] ?? null) : null;
  const photoInvalid = Boolean(photoError);

  function setPhotos(next: File[]) {
    setPhotoFiles(next);
    setServerErrors((current) => {
      const cleared = { ...current };
      for (const key of shiftReportPhotoKeys) {
        delete cleared[key];
      }
      return cleared;
    });
    setFormError(null);
    publishClientErrors(date, numbers, next, shownTotal, shownCashEnd);
  }

  function addPhoto(file: File | null) {
    if (!file || photoFiles.length >= shiftReportPhotoMax) {
      return;
    }
    setPhotos([...photoFiles, file]);
  }

  function removePhoto(index: number) {
    setPhotos(photoFiles.filter((_, photoIndex) => photoIndex !== index));
  }

  function markEntered(key: ShiftReportNumberKey, value: boolean) {
    setEntered((current) => (current[key] === value ? current : { ...current, [key]: value }));
  }

  function clearPrefilledNumber(key: ShiftReportNumberKey) {
    if (entered[key]) {
      return;
    }

    if (key === "shiftTotal") {
      if (shownTotal.length === 0) {
        return;
      }
      setManualTotal("");
      setServerErrors((current) => withoutField(current, "shiftTotal"));
      setFormError(null);
      publishClientErrors(date, numbers, photoFiles, "", shownCashEnd);
      return;
    }

    const currentValue = key === "cashEnd" ? shownCashEnd : numbers[key];
    if (currentValue.length === 0) {
      return;
    }

    const nextNumbers = { ...numbers, [key]: "" };
    const nextManual = yandexFields.some((field) => field === key) ? null : manualTotal;
    const nextManualCashEnd = key === "cashEnd" ? "" : cashEndInputs.some((field) => field === key) ? null : manualCashEnd;
    setNumbers(nextNumbers);
    if (nextManual !== manualTotal) {
      setManualTotal(null);
      markEntered("shiftTotal", false);
    }
    if (nextManualCashEnd !== manualCashEnd) {
      setManualCashEnd(nextManualCashEnd);
      if (key !== "cashEnd") {
        markEntered("cashEnd", false);
      }
    }
    if (key === "mileageStart" || key === "cashStart") {
      setTouchedStart((current) => ({ ...current, [key]: true }));
    }
    setServerErrors((current) => {
      const cleared = withoutField(current, key);
      return nextManualCashEnd !== manualCashEnd ? withoutField(cleared, "cashEnd") : cleared;
    });
    setFormError(null);
    publishClientErrors(
      date,
      nextNumbers,
      photoFiles,
      totalText(nextManual, nextNumbers),
      cashEndText(nextManualCashEnd, nextNumbers),
    );
  }

  function numberControl(key: ShiftReportEntryKey) {
    const error = numberError(key);
    const noteId = `${fieldId(key)}-note`;
    const errorId = `${fieldId(key)}-error`;
    const describedBy = [key === "cashTips" ? noteId : null, error ? errorId : null].filter(Boolean).join(" ");
    return (
      <div key={key} className="grid min-w-0 gap-1.5">
        <FieldLabel htmlFor={fieldId(key)}>{shiftReportMessages[key]}</FieldLabel>
        <NumberInput
          id={fieldId(key)}
          type="text"
          inputMode="decimal"
          value={key === "cashEnd" ? shownCashEnd : numbers[key]}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          onKeyDown={(event) => {
            if (event.key === "e" || event.key === "E" || event.key === "+") {
              event.preventDefault();
            }
          }}
          onFocus={() => {
            clearPrefilledNumber(key);
          }}
          onChange={(event) => {
            const accepted = acceptShiftReportNumber(event.target.value);
            if (accepted == null) {
              return;
            }
            const nextNumbers = { ...numbers, [key]: accepted };
            const nextManual = yandexFields.some((field) => field === key) ? null : manualTotal;
            const nextManualCashEnd = key === "cashEnd" ? accepted : cashEndInputs.some((field) => field === key) ? null : manualCashEnd;
            setNumbers(nextNumbers);
            markEntered(key, true);
            if (nextManual !== manualTotal) {
              setManualTotal(null);
              markEntered("shiftTotal", false);
            }
            if (nextManualCashEnd !== manualCashEnd) {
              setManualCashEnd(nextManualCashEnd);
              if (key !== "cashEnd") {
                markEntered("cashEnd", false);
              }
            }
            if (key === "mileageStart" || key === "cashStart") {
              setTouchedStart((current) => ({ ...current, [key]: true }));
            }
            setServerErrors((current) => {
              const cleared = withoutField(current, key);
              return nextManualCashEnd !== manualCashEnd ? withoutField(cleared, "cashEnd") : cleared;
            });
            setFormError(null);
            publishClientErrors(
              date,
              nextNumbers,
              photoFiles,
              totalText(nextManual, nextNumbers),
              cashEndText(nextManualCashEnd, nextNumbers),
            );
          }}
          className={cn("bg-background", controlClass(Boolean(error)))}
        />
        {key === "cashTips" ? (
          <p id={noteId} className="font-sans text-sm leading-5 text-muted-foreground">
            {shiftReportMessages.cashTipsNote}
          </p>
        ) : null}
        <FieldErrorLine id={errorId} code={error} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link
          to={paths.carReports}
          params={{ carId }}
          aria-label={shiftReportMessages.back}
          className="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-md text-foreground"
        >
          <ChevronLeftIcon className="size-5" aria-hidden />
        </Link>
        <PageTitle className="min-w-0 truncate">
          {plate ? shiftReportMessages.createForCar(plate) : shiftReportMessages.create}
        </PageTitle>
      </div>
      <div className="grid gap-3">
        <div className="grid min-w-0 max-w-full gap-1.5">
          <FieldLabel htmlFor={fieldId("date")}>{shiftReportMessages.dateLabel(visibleDate ?? today)}</FieldLabel>
          <Input
            id={fieldId("date")}
            type="date"
            value={date}
            aria-label={visibleDate ? shiftReportMessages.dateLabel(visibleDate) : undefined}
            aria-invalid={Boolean(shownErrors.date) || shiftRejected}
            aria-describedby={shownErrors.date ? "shift-report-date-error" : undefined}
            onChange={(event) => {
              const nextDate = event.target.value;
              setDate(nextDate);
              setServerErrors((current) => withoutField(current, "date"));
              setFormError(null);
              publishClientErrors(nextDate, numbers, photoFiles, shownTotal, shownCashEnd);
            }}
            className={cn(
              "block w-full min-w-0 max-w-full bg-background [&::-webkit-date-and-time-value]:min-w-0 [&::-webkit-datetime-edit]:min-w-0",
              controlClass(Boolean(shownErrors.date) || shiftRejected),
            )}
          />
          <FieldErrorLine id="shift-report-date-error" code={shownErrors.date ?? null} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ShiftSwitch
            value={shift}
            invalid={shiftRejected}
            dayLabel={shiftReportMessages.day}
            nightLabel={shiftReportMessages.night}
            onChange={(next) => {
              setShift(next);
              setFormError(null);
            }}
          />
          <Button type="button" variant="outline" onClick={resetForm}>
            {shiftReportMessages.reset}
          </Button>
        </div>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submitCreate();
        }}
      >
        <section className="flex flex-col gap-2">
          <SectionLabel>{shiftReportMessages.onLine}</SectionLabel>
          <div className="grid grid-cols-2 gap-2">{lineFields.map((key) => numberControl(key))}</div>
        </section>

        <section className="flex flex-col gap-2 rounded-3xl bg-yandex/10 p-2.5">
          <div className="flex items-center gap-2 px-1.5 pt-1">
            <YandexMark />
            <h2 className="font-sans text-sm font-semibold text-foreground">{shiftReportMessages.yandex}</h2>
          </div>
          <div className="grid grid-cols-2 gap-2">{yandexFields.map((key) => numberControl(key))}</div>
        </section>

        <section className="flex flex-col gap-2">
          <SectionLabel>{shiftReportMessages.cashSection}</SectionLabel>
          <div className="grid grid-cols-2 gap-2">
            {cashFields.map((key) => numberControl(key))}
            <div className="col-span-2">{numberControl("cashTips")}</div>
          </div>
        </section>

        <div className="grid gap-1.5 rounded-2xl bg-muted px-3.5 py-3.5">
          <FieldLabel htmlFor={fieldId("shiftTotal")}>{shiftReportMessages.shiftTotal}</FieldLabel>
          <NumberInput
            id={fieldId("shiftTotal")}
            type="text"
            inputMode="decimal"
            value={shownTotal}
            aria-invalid={Boolean(shownErrors.shiftTotal)}
            aria-describedby={shownErrors.shiftTotal ? `${fieldId("shiftTotal")}-error` : undefined}
            onKeyDown={(event) => {
              if (event.key === "e" || event.key === "E" || event.key === "+") {
                event.preventDefault();
              }
            }}
            onFocus={() => {
              clearPrefilledNumber("shiftTotal");
            }}
            onChange={(event) => {
              const accepted = acceptShiftReportNumber(event.target.value);
              if (accepted == null) {
                return;
              }
              setManualTotal(accepted);
              markEntered("shiftTotal", true);
              setServerErrors((current) => withoutField(current, "shiftTotal"));
              setFormError(null);
              publishClientErrors(date, numbers, photoFiles, accepted, shownCashEnd);
            }}
            className={cn("bg-background text-2xl font-semibold", controlClass(Boolean(shownErrors.shiftTotal)))}
          />
          <FieldErrorLine id={`${fieldId("shiftTotal")}-error`} code={shownErrors.shiftTotal ?? null} />
        </div>

        <div className="flex flex-wrap gap-2">
          {emptyPhotoKey ? (
            <button
              type="button"
              aria-label={shiftReportMessages.addPhoto}
              aria-invalid={photoInvalid}
              className={cn(
                "flex size-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-border bg-muted text-muted-foreground",
                photoInvalid && "border-destructive text-destructive",
              )}
              onClick={() => photoInputRef.current?.click()}
            >
              <PlusIcon className="size-6" aria-hidden />
            </button>
          ) : null}
          {photoFiles.map((file, index) => (
            <ReportPhoto
              key={`${file.name}-${file.size}-${index}`}
              file={file}
              invalid={shownErrors[shiftReportPhotoKeys[index] ?? "photo1"] != null}
              onRemove={() => removePhoto(index)}
            />
          ))}
        </div>
        {emptyPhotoKey ? (
          <input
            ref={photoInputRef}
            id={fieldId(emptyPhotoKey)}
            type="file"
            accept="image/*"
            aria-invalid={photoInvalid}
            aria-describedby={photoError ? "shift-report-photos-error" : undefined}
            className={cn("sr-only", photoInvalid && "border-destructive")}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0] ?? null;
              event.currentTarget.value = "";
              addPhoto(file);
            }}
          />
        ) : null}
        {photoError ? (
          <p id="shift-report-photos-error" className="font-sans text-sm text-destructive">
            {shiftReportMessages.fieldError.image}
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="font-sans text-sm text-destructive">
            {shiftReportMessages.formError[formError]}
          </p>
        ) : null}
        <Button type="submit">{shiftReportMessages.create}</Button>
      </form>
    </div>
  );
}
