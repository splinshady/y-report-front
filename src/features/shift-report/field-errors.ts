export const shiftReportEntryKeys = [
  "mileageStart",
  "mileageEnd",
  "cashless",
  "cash",
  "discount",
  "tip",
  "wash",
  "lineTime",
  "cashStart",
  "cashEnd",
  "fuel",
  "cashTips",
] as const;

export const shiftReportNumberKeys = [...shiftReportEntryKeys, "shiftTotal"] as const;

const optionalEntryKeys = new Set<ShiftReportEntryKey>(["cashTips", "fuel"]);

const shiftReportNumberDraft = /^-?\d*\.?\d{0,2}$/;

export function acceptShiftReportNumber(value: string): string | null {
  const normalized = value.replaceAll(",", ".");
  if (!shiftReportNumberDraft.test(normalized)) {
    return null;
  }

  return normalized;
}

export const shiftReportPhotoSlots = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const shiftReportPhotoMin = 4;

export const shiftReportPhotoMax = shiftReportPhotoSlots.length;

export const shiftReportPhotoKeys = [
  "photo1",
  "photo2",
  "photo3",
  "photo4",
  "photo5",
  "photo6",
  "photo7",
  "photo8",
  "photo9",
  "photo10",
] as const;

export type ShiftReportEntryKey = (typeof shiftReportEntryKeys)[number];

export type ShiftReportNumberKey = (typeof shiftReportNumberKeys)[number];

export type ShiftReportPhotoKey = (typeof shiftReportPhotoKeys)[number];

export type ShiftReportField = "date" | ShiftReportNumberKey | ShiftReportPhotoKey;

export type ShiftReportFieldCode = "required" | "number" | "date" | "image";

export type ShiftReportFieldErrors = Partial<Record<ShiftReportField, ShiftReportFieldCode>>;

export type ShiftReportFormError = "shift" | "duplicate" | "save";

export function shiftReportDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isShiftReportDateAllowed(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function shiftReportFieldErrors(input: {
  date: string;
  numbers: Record<ShiftReportEntryKey, string>;
  photos: readonly (File | null)[];
}): ShiftReportFieldErrors {
  const fields: ShiftReportFieldErrors = {};
  const date = input.date.trim();
  if (date.length === 0) {
    fields.date = "required";
  } else if (!isShiftReportDateAllowed(date)) {
    fields.date = "date";
  }

  for (const key of shiftReportEntryKeys) {
    const value = input.numbers[key].trim();
    if (value.length === 0) {
      if (!optionalEntryKeys.has(key)) {
        fields[key] = "required";
      }
      continue;
    }
    if (!Number.isFinite(Number(value))) {
      fields[key] = "number";
    }
  }

  const photos = input.photos.slice(0, shiftReportPhotoMax);
  for (let index = 0; index < shiftReportPhotoMin; index += 1) {
    const key = shiftReportPhotoKeys[index];
    if (!key) {
      continue;
    }
    const file = photos[index];
    if (!file) {
      fields[key] = "required";
      continue;
    }
    if (file.type.length > 0 && !file.type.startsWith("image/")) {
      fields[key] = "image";
    }
  }
  for (let index = shiftReportPhotoMin; index < photos.length; index += 1) {
    const key = shiftReportPhotoKeys[index];
    const file = photos[index];
    if (!key || !file) {
      continue;
    }
    if (file.type.length > 0 && !file.type.startsWith("image/")) {
      fields[key] = "image";
    }
  }

  return fields;
}

export function firstShiftReportField(fields: ShiftReportFieldErrors): ShiftReportField | null {
  const order: ShiftReportField[] = ["date", ...shiftReportNumberKeys, ...shiftReportPhotoKeys];
  return order.find((key) => fields[key] != null) ?? null;
}
