import { type ShiftReportShift } from "./api";
import {
  shiftReportEntryKeys,
  shiftReportNumberKeys,
  shiftReportPhotoMax,
  type ShiftReportEntryKey,
  type ShiftReportNumberKey,
} from "./field-errors";

export type ShiftReportDraftPhoto = {
  name: string;
  contentType: string;
  data: string;
};

export type ShiftReportDraft = {
  date: string;
  shift: ShiftReportShift;
  numbers: Record<ShiftReportEntryKey, string>;
  shiftTotal: string | null;
  manualCashEnd: string | null;
  touchedStart: { mileageStart: boolean; cashStart: boolean };
  entered: Record<ShiftReportNumberKey, boolean>;
  photos: ShiftReportDraftPhoto[];
};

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

function storageKey(carId: string) {
  return `y-report.shift-report-draft.${carId}`;
}

function isPhoto(value: unknown): value is ShiftReportDraftPhoto {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const photo = value as Partial<ShiftReportDraftPhoto>;
  return typeof photo.name === "string" && typeof photo.contentType === "string" && typeof photo.data === "string";
}

function draftFromUnknown(value: unknown): ShiftReportDraft | null {
  if (value == null || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<ShiftReportDraft>;
  if (typeof record.date !== "string" || (record.shift !== "day" && record.shift !== "night")) {
    return null;
  }
  const source = (record.numbers ?? {}) as Partial<Record<ShiftReportEntryKey, unknown>>;
  const numbers = { ...emptyNumbers };
  for (const key of shiftReportEntryKeys) {
    const field = source[key];
    numbers[key] = typeof field === "string" ? field : "";
  }
  const photos = Array.isArray(record.photos) ? record.photos.filter(isPhoto).slice(0, shiftReportPhotoMax) : [];
  const enteredSource = (record.entered ?? {}) as Partial<Record<ShiftReportNumberKey, unknown>>;
  const entered = { ...emptyEntered };
  for (const key of shiftReportNumberKeys) {
    entered[key] = enteredSource[key] === true;
  }
  return {
    date: record.date,
    shift: record.shift,
    numbers,
    shiftTotal: typeof record.shiftTotal === "string" ? record.shiftTotal : null,
    manualCashEnd: typeof record.manualCashEnd === "string" ? record.manualCashEnd : null,
    touchedStart: {
      mileageStart: record.touchedStart?.mileageStart === true,
      cashStart: record.touchedStart?.cashStart === true,
    },
    entered,
    photos,
  };
}

export function readShiftReportDraft(carId: string): ShiftReportDraft | null {
  try {
    const raw = localStorage.getItem(storageKey(carId));
    if (!raw) {
      return null;
    }
    return draftFromUnknown(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeShiftReportDraft(carId: string, draft: ShiftReportDraft) {
  try {
    localStorage.setItem(storageKey(carId), JSON.stringify(draft));
  } catch {
    try {
      localStorage.setItem(storageKey(carId), JSON.stringify({ ...draft, photos: [] }));
    } catch {
      return;
    }
  }
}

export function clearShiftReportDraft(carId: string) {
  try {
    localStorage.removeItem(storageKey(carId));
  } catch {
    return;
  }
}

export async function photoDraft(file: File): Promise<ShiftReportDraftPhoto> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return { name: file.name, contentType: file.type, data: btoa(binary) };
}

export function fileFromPhotoDraft(photo: ShiftReportDraftPhoto): File {
  const binary = atob(photo.data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new File([bytes], photo.name, { type: photo.contentType });
}
