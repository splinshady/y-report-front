import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ComponentProps } from "react";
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
  type ShiftReportUpdatePhoto,
} from "./api";
import {
  acceptShiftReportNumber,
  firstShiftReportField,
  shiftReportFieldErrors,
  shiftReportPhotoKeys,
  shiftReportPhotoMax,
  shiftReportPhotoSlots,
  type ShiftReportEntryKey,
  type ShiftReportField,
  type ShiftReportFieldCode,
  type ShiftReportFieldErrors,
  type ShiftReportFormError,
  type ShiftReportNumberKey,
} from "./field-errors";
import { shiftReportMessages } from "./messages";
import { formatShiftReportTotal, shiftReportCashEnd, shiftReportTotal } from "./shift-total";

const lineFields = ["mileageStart", "mileageEnd", "lineTime", "wash", "fuel"] as const satisfies readonly ShiftReportEntryKey[];
const yandexFields = ["cashless", "cash", "discount", "tip"] as const satisfies readonly ShiftReportEntryKey[];
const cashFields = ["cashStart", "cashEnd"] as const satisfies readonly ShiftReportEntryKey[];
const cashEndInputs = ["cashStart", "cash", "wash"] as const satisfies readonly ShiftReportEntryKey[];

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

type EditPhoto =
  | { kind: "kept"; slot: number; blob: Blob; name: string }
  | { kind: "new"; file: File };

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

function focusField(field: ShiftReportField, skipClearOnFocus?: { current: boolean }) {
  if (skipClearOnFocus) {
    skipClearOnFocus.current = true;
  }
  document.getElementById(fieldId(field))?.focus();
  if (skipClearOnFocus) {
    skipClearOnFocus.current = false;
  }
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

function numbersFromReport(report: ShiftReport): Record<ShiftReportEntryKey, string> {
  return {
    mileageStart: formatShiftReportTotal(report.mileageStart),
    mileageEnd: formatShiftReportTotal(report.mileageEnd),
    cashless: formatShiftReportTotal(report.cashless),
    cash: formatShiftReportTotal(report.cash),
    discount: formatShiftReportTotal(report.discount),
    tip: formatShiftReportTotal(report.tip),
    wash: formatShiftReportTotal(report.wash),
    lineTime: formatShiftReportTotal(report.lineTime),
    cashStart: formatShiftReportTotal(report.cashStart),
    cashEnd: formatShiftReportTotal(report.cashEnd),
    fuel: formatShiftReportTotal(report.fuel),
    cashTips: report.cashTips == null ? "" : formatShiftReportTotal(report.cashTips),
  };
}

function photoAsFile(photo: EditPhoto): File {
  if (photo.kind === "new") {
    return photo.file;
  }

  return new File([photo.blob], photo.name, { type: photo.blob.type || "image/png" });
}

function EditPhotoPreview({
  photo,
  invalid,
  onRemove,
}: {
  photo: EditPhoto;
  invalid: boolean;
  onRemove: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const name = photo.kind === "new" ? photo.file.name : photo.name;

  useEffect(() => {
    const source = photo.kind === "new" ? photo.file : photo.blob;
    const next = URL.createObjectURL(source);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
    };
  }, [photo]);

  return (
    <div
      className={cn(
        "relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted",
        invalid && "ring-2 ring-destructive",
      )}
    >
      {url ? <img src={url} alt={name} className="size-full object-cover" /> : null}
      <button
        type="button"
        aria-label={shiftReportMessages.removePhoto(name)}
        className="absolute top-1 right-1 inline-flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground"
        onClick={onRemove}
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function ShiftReportEditPage({
  carId,
  reportId,
  api,
  carsApi,
  onSaved,
}: {
  carId: string;
  reportId: string;
  api: ShiftReportApi;
  carsApi: Pick<CarsApi, "list">;
  onSaved?: (reportId: string) => void;
}) {
  const [plate, setPlate] = useState("");
  const [report, setReport] = useState<ShiftReport | null>(null);
  const [numbers, setNumbers] = useState<Record<ShiftReportEntryKey, string> | null>(null);
  const [manualTotal, setManualTotal] = useState<string | null>(null);
  const [manualCashEnd, setManualCashEnd] = useState<string | null>(null);
  const [entered, setEntered] = useState(emptyEntered);
  const [photos, setPhotosState] = useState<EditPhoto[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [clientErrors, setClientErrors] = useState<ShiftReportFieldErrors>({});
  const [serverErrors, setServerErrors] = useState<ShiftReportFieldErrors>({});
  const [formError, setFormError] = useState<ShiftReportFormError | null>(null);
  const [saving, setSaving] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const skipClearOnFocus = useRef(false);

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
    void api
      .readById(reportId)
      .then(async (loaded) => {
        if (!active || !loaded || loaded.carId !== carId) {
          return;
        }

        const loadedPhotos: EditPhoto[] = [];
        for (const slot of shiftReportPhotoSlots) {
          const blob = await api.readPhoto(loaded.id, slot);
          if (!blob) {
            continue;
          }
          loadedPhotos.push({ kind: "kept", slot, blob, name: `photo-${slot}` });
        }
        if (!active) {
          return;
        }

        setReport(loaded);
        setNumbers(numbersFromReport(loaded));
        setManualTotal(formatShiftReportTotal(loaded.shiftTotal));
        setManualCashEnd(formatShiftReportTotal(loaded.cashEnd));
        setPhotosState(loadedPhotos.slice(0, shiftReportPhotoMax));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api, carId, reportId]);

  if (!report || !numbers) {
    return null;
  }

  if (!report.canEdit) {
    return null;
  }

  const loadedReport = report;
  const loadedNumbers = numbers;
  const visibleDate = calendarDate(loadedReport.date);
  const shownTotal = totalText(manualTotal, loadedNumbers);
  const shownCashEnd = cashEndText(manualCashEnd, loadedNumbers);
  const shownErrors: ShiftReportFieldErrors = attempted ? { ...clientErrors, ...serverErrors } : serverErrors;
  const showCashTips = loadedReport.canEditCashTips;
  const photoFiles = photos.map(photoAsFile);

  function errorsFor(
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
    nextTotal: string,
    nextCashEnd: string,
  ) {
    return withTotalError(
      shiftReportFieldErrors({
        date: loadedReport.date,
        numbers: { ...nextNumbers, cashEnd: nextCashEnd },
        photos: nextPhotos,
      }),
      nextTotal,
    );
  }

  function publishClientErrors(
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
    nextTotal: string,
    nextCashEnd: string,
  ) {
    if (!attempted) {
      return;
    }
    setClientErrors(errorsFor(nextNumbers, nextPhotos, nextTotal, nextCashEnd));
  }

  async function submitUpdate() {
    if (saving) {
      return;
    }

    const nextErrors = errorsFor(loadedNumbers, photoFiles, shownTotal, shownCashEnd);
    setAttempted(true);
    setClientErrors(nextErrors);
    setServerErrors({});
    setFormError(null);
    const firstInvalid = firstShiftReportField(nextErrors);
    if (firstInvalid && firstInvalid !== "date") {
      focusField(firstInvalid, skipClearOnFocus);
      return;
    }
    if (firstInvalid === "date") {
      return;
    }

    const mileageStart = parsedNumber(loadedNumbers.mileageStart);
    const mileageEnd = parsedNumber(loadedNumbers.mileageEnd);
    const cashless = parsedNumber(loadedNumbers.cashless);
    const cash = parsedNumber(loadedNumbers.cash);
    const discount = parsedNumber(loadedNumbers.discount);
    const tip = parsedNumber(loadedNumbers.tip);
    const wash = parsedNumber(loadedNumbers.wash);
    const lineTime = parsedNumber(loadedNumbers.lineTime);
    const cashStart = parsedNumber(loadedNumbers.cashStart);
    const cashEnd = parsedNumber(shownCashEnd);
    const fuel = parsedNumber(loadedNumbers.fuel) ?? 0;
    const cashTips = showCashTips ? parsedNumber(loadedNumbers.cashTips) : loadedReport.cashTips;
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
      const payloadPhotos: ShiftReportUpdatePhoto[] = await Promise.all(
        photos.map(async (photo) => (photo.kind === "kept" ? { slot: photo.slot } : readPhotoFile(photo.file))),
      );
      const updated = await api.update(loadedReport.id, {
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
        photos: payloadPhotos,
      });
      onSaved?.(updated.id);
    } catch (error) {
      if (error instanceof ShiftReportRequestError) {
        setServerErrors(error.fields);
        setFormError(error.form);
        const serverField = firstShiftReportField(error.fields);
        if (serverField && serverField !== "date") {
          focusField(serverField, skipClearOnFocus);
        }
        return;
      }
      setFormError("save");
    } finally {
      setSaving(false);
    }
  }

  function numberError(key: ShiftReportEntryKey): ShiftReportFieldCode | null {
    return shownErrors[key] ?? null;
  }

  const photoError = shiftReportPhotoKeys.map((key) => shownErrors[key]).find((code) => code != null);
  const emptyPhotoKey = photos.length < shiftReportPhotoMax ? (shiftReportPhotoKeys[photos.length] ?? null) : null;
  const photoInvalid = Boolean(photoError);

  function setPhotos(next: EditPhoto[]) {
    setPhotosState(next);
    setServerErrors((current) => {
      const cleared = { ...current };
      for (const key of shiftReportPhotoKeys) {
        delete cleared[key];
      }
      return cleared;
    });
    setFormError(null);
    publishClientErrors(loadedNumbers, next.map(photoAsFile), shownTotal, shownCashEnd);
  }

  function addPhoto(file: File | null) {
    if (!file || photos.length >= shiftReportPhotoMax) {
      return;
    }
    setPhotos([...photos, { kind: "new", file }]);
  }

  function removePhoto(index: number) {
    setPhotos(photos.filter((_, photoIndex) => photoIndex !== index));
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
      publishClientErrors(loadedNumbers, photoFiles, "", shownCashEnd);
      return;
    }

    const currentValue = key === "cashEnd" ? shownCashEnd : loadedNumbers[key];
    if (currentValue.length === 0) {
      return;
    }

    const nextNumbers = { ...loadedNumbers, [key]: "" };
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
    setServerErrors((current) => {
      const cleared = withoutField(current, key);
      return nextManualCashEnd !== manualCashEnd ? withoutField(cleared, "cashEnd") : cleared;
    });
    setFormError(null);
    publishClientErrors(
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
          value={key === "cashEnd" ? shownCashEnd : loadedNumbers[key]}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          onKeyDown={(event) => {
            if (event.key === "e" || event.key === "E" || event.key === "+") {
              event.preventDefault();
            }
          }}
          onFocus={() => {
            if (skipClearOnFocus.current) {
              return;
            }
            clearPrefilledNumber(key);
          }}
          onChange={(event) => {
            const accepted = acceptShiftReportNumber(event.target.value);
            if (accepted == null) {
              return;
            }
            const nextNumbers = { ...loadedNumbers, [key]: accepted };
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
            setServerErrors((current) => {
              const cleared = withoutField(current, key);
              return nextManualCashEnd !== manualCashEnd ? withoutField(cleared, "cashEnd") : cleared;
            });
            setFormError(null);
            publishClientErrors(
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

  const shiftLabel = loadedReport.shift === "day" ? shiftReportMessages.day : shiftReportMessages.night;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link
          to={paths.shiftReportView}
          params={{ carId, reportId }}
          aria-label={shiftReportMessages.back}
          className="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-md text-foreground"
        >
          <ChevronLeftIcon className="size-5" aria-hidden />
        </Link>
        <PageTitle className="min-w-0 truncate">
          {plate ? shiftReportMessages.editForCar(plate) : shiftReportMessages.edit}
        </PageTitle>
      </div>
      <div className="grid gap-1">
        {plate ? <p className="font-sans text-lg font-semibold tracking-tight text-foreground">{plate}</p> : null}
        <p className="font-sans text-sm text-muted-foreground">
          {visibleDate ? <span>{shiftReportMessages.dateLabel(visibleDate)}</span> : null}
          {visibleDate ? <span> · </span> : null}
          <span>{shiftLabel}</span>
        </p>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submitUpdate();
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
            {showCashTips ? <div className="col-span-2">{numberControl("cashTips")}</div> : null}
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
              if (skipClearOnFocus.current) {
                return;
              }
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
              publishClientErrors(loadedNumbers, photoFiles, accepted, shownCashEnd);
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
          {photos.map((photo, index) => (
            <EditPhotoPreview
              key={photo.kind === "kept" ? `kept-${photo.slot}` : `${photo.file.name}-${photo.file.size}-${index}`}
              photo={photo}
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
        <Button type="submit">{shiftReportMessages.save}</Button>
        <Button type="button" variant="outline" asChild>
          <Link to={paths.shiftReportView} params={{ carId, reportId }}>
            {shiftReportMessages.cancel}
          </Link>
        </Button>
      </form>
    </div>
  );
}
