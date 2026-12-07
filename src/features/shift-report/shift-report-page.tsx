import { useEffect, useState } from "react";
import { ShiftSwitch } from "../../components/shift-switch";
import { Button } from "../../components/ui/button";
import { FieldLabel } from "../../components/ui/field-label";
import { FileAttachment } from "../../components/ui/file-attachment";
import { Input } from "../../components/ui/input";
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
  shiftReportEntryKeys,
  shiftReportFieldErrors,
  type ShiftReportEntryKey,
  type ShiftReportField,
  type ShiftReportFieldCode,
  type ShiftReportFieldErrors,
  type ShiftReportFormError,
} from "./field-errors";
import { shiftReportMessages } from "./messages";
import { previousShiftReport } from "./previous-report";
import { shiftReportTotal } from "./shift-total";

const numberFields = shiftReportEntryKeys.map((key) => ({
  key,
  label: shiftReportMessages[key],
}));

const emptyNumbers: Record<ShiftReportEntryKey, string> = {
  mileageStart: "",
  mileageEnd: "",
  cashless: "",
  cash: "",
  discount: "",
  tip: "",
  wash: "",
  lineTime: "",
  cashStart: "",
  cashEnd: "",
};

const untouchedStart = { mileageStart: false, cashStart: false };

const photoSlots = [1, 2, 3, 4] as const;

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
  const [date, setDate] = useState(() => shiftReportDateKey(today));
  const [shift, setShift] = useState<ShiftReportShift>("day");
  const [numbers, setNumbers] = useState(emptyNumbers);
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const [touchedStart, setTouchedStart] = useState(untouchedStart);
  const [photoFiles, setPhotoFiles] = useState<[File | null, File | null, File | null, File | null]>([
    null,
    null,
    null,
    null,
  ]);
  const [attempted, setAttempted] = useState(false);
  const [clientErrors, setClientErrors] = useState<ShiftReportFieldErrors>({});
  const [serverErrors, setServerErrors] = useState<ShiftReportFieldErrors>({});
  const [formError, setFormError] = useState<ShiftReportFormError | null>(null);
  const [saving, setSaving] = useState(false);
  const visibleDate = calendarDate(date);
  const total = shiftReportTotal(numbers);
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
    setNumbers(emptyNumbers);
    setTouchedStart(untouchedStart);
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
    setNumbers((current) => {
      const mileageStart = touchedStart.mileageStart
        ? current.mileageStart
        : previous
          ? String(previous.mileageEnd)
          : "";
      const cashStart = touchedStart.cashStart
        ? current.cashStart
        : previous
          ? String(previous.cashEnd)
          : "";
      if (mileageStart === current.mileageStart && cashStart === current.cashStart) {
        return current;
      }

      return { ...current, mileageStart, cashStart };
    });
  }, [date, reports, shift, touchedStart]);

  function errorsFor(
    nextDate: string,
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
  ) {
    return shiftReportFieldErrors({
      date: nextDate,
      numbers: nextNumbers,
      photos: nextPhotos,
    });
  }

  function publishClientErrors(
    nextDate: string,
    nextNumbers: Record<ShiftReportEntryKey, string>,
    nextPhotos: readonly (File | null)[],
  ) {
    if (!attempted) {
      return;
    }
    setClientErrors(errorsFor(nextDate, nextNumbers, nextPhotos));
  }

  async function submitCreate() {
    if (saving) {
      return;
    }

    const nextErrors = errorsFor(date, numbers, photoFiles);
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
    const cashEnd = parsedNumber(numbers.cashEnd);
    const shiftTotal = shiftReportTotal(numbers);
    const [first, second, third, fourth] = photoFiles;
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
      !first ||
      !second ||
      !third ||
      !fourth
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
        shiftTotal,
        photos: [
          await readPhotoFile(first),
          await readPhotoFile(second),
          await readPhotoFile(third),
          await readPhotoFile(fourth),
        ],
      });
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

  function numberError(key: ShiftReportEntryKey): ShiftReportFieldCode | null {
    return shownErrors[key] ?? null;
  }

  const photoError = photoSlots
    .map((slot) => shownErrors[`photo${slot}`])
    .find((code) => code != null);

  return (
    <div className="flex flex-col gap-3">
      {plate ? <p className="font-sans text-sm font-medium text-foreground">{plate}</p> : null}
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
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submitCreate();
        }}
      >
        <div className="grid gap-1.5">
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
              publishClientErrors(nextDate, numbers, photoFiles);
            }}
            className={controlClass(Boolean(shownErrors.date) || shiftRejected)}
          />
          {shownErrors.date ? (
            <p id="shift-report-date-error" className="font-sans text-sm text-destructive">
              {shiftReportMessages.fieldError[shownErrors.date]}
            </p>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        {numberFields.map((field) => {
          const error = numberError(field.key);
          return (
            <div key={field.key} className="grid min-w-0 gap-1.5">
              <FieldLabel htmlFor={fieldId(field.key)}>{field.label}</FieldLabel>
              <Input
                id={fieldId(field.key)}
                type="number"
                inputMode="decimal"
                step="any"
                value={numbers[field.key]}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${fieldId(field.key)}-error` : undefined}
                onKeyDown={(event) => {
                  if (event.key === "e" || event.key === "E" || event.key === "+") {
                    event.preventDefault();
                  }
                }}
                onChange={(event) => {
                  const accepted = acceptShiftReportNumber(event.target.value);
                  if (accepted == null) {
                    return;
                  }
                  const nextNumbers = { ...numbers, [field.key]: accepted };
                  setNumbers(nextNumbers);
                  if (field.key === "mileageStart" || field.key === "cashStart") {
                    setTouchedStart((current) => ({ ...current, [field.key]: true }));
                  }
                  setServerErrors((current) => withoutField(current, field.key));
                  setFormError(null);
                  publishClientErrors(date, nextNumbers, photoFiles);
                }}
                className={controlClass(Boolean(error))}
              />
              {error ? (
                <p id={`${fieldId(field.key)}-error`} className="font-sans text-sm text-destructive">
                  {shiftReportMessages.fieldError[error]}
                </p>
              ) : null}
            </div>
          );
        })}
        <div className="grid min-w-0 gap-1.5">
          <FieldLabel htmlFor={fieldId("shiftTotal")}>{shiftReportMessages.shiftTotal}</FieldLabel>
          <Input
            id={fieldId("shiftTotal")}
            type="number"
            inputMode="decimal"
            readOnly
            value={String(total)}
            aria-invalid={Boolean(shownErrors.shiftTotal)}
            aria-describedby={shownErrors.shiftTotal ? `${fieldId("shiftTotal")}-error` : undefined}
            className={controlClass(Boolean(shownErrors.shiftTotal))}
          />
          {shownErrors.shiftTotal ? (
            <p id={`${fieldId("shiftTotal")}-error`} className="font-sans text-sm text-destructive">
              {shiftReportMessages.fieldError[shownErrors.shiftTotal]}
            </p>
          ) : null}
        </div>
        </div>
        <div className="grid grid-cols-1 gap-3">
        {photoSlots.map((slot, index) => {
          const key = `photo${slot}` as const;
          const invalid = shownErrors[key] != null;
          const code = shownErrors[key];
          return (
            <FileAttachment
              key={slot}
              id={fieldId(key)}
              file={photoFiles[index]}
              accept="image/*"
              invalid={invalid}
              saving={saving}
              emptyTitle={shiftReportMessages.photoSlot(slot)}
              errorText={
                code === "image"
                  ? shiftReportMessages.fieldError.image
                  : code
                    ? shiftReportMessages.photoMissing
                    : null
              }
              aria-describedby={photoError ? "shift-report-photos-error" : undefined}
              onFileChange={(file) => {
                const next = [...photoFiles] as [File | null, File | null, File | null, File | null];
                next[index] = file;
                setPhotoFiles(next);
                setServerErrors((current) => withoutField(current, key));
                setFormError(null);
                publishClientErrors(date, numbers, next);
              }}
            />
          );
        })}
        </div>
        {photoError ? (
          <p id="shift-report-photos-error" className="font-sans text-sm text-destructive">
            {photoError === "image" ? shiftReportMessages.fieldError.image : shiftReportMessages.photoMissing}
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
