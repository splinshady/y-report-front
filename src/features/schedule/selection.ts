export type Shift = "day" | "night";

export type ShiftStatus = "draft" | "requested" | "approved";

export type ShiftSlot = {
  status: ShiftStatus;
  createdByName?: string;
  approvedByName?: string | null;
};

export type Assignment = {
  day?: ShiftSlot;
  night?: ShiftSlot;
};

export type ScheduleAssignments = Readonly<Record<string, Assignment>>;

export type CalendarMonth = {
  year: number;
  monthIndex: number;
};

function dateValue(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateFromKey(key: string): Date {
  const [yearText, monthText, dayText] = key.split("-");
  return new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
}

function windowEnd(today: Date): Date {
  return new Date(today.getFullYear(), today.getMonth() + 2, 0);
}

export function isSelectable(date: Date, today: Date): boolean {
  const value = dateValue(date);
  return value >= dateValue(today) && value <= dateValue(windowEnd(today));
}

export function openMonths(today: Date): readonly [CalendarMonth, CalendarMonth] {
  const current: CalendarMonth = {
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  };
  const next = new Date(current.year, current.monthIndex + 1, 1);

  return [current, { year: next.getFullYear(), monthIndex: next.getMonth() }];
}

function datesFromEarlier(start: Date, end: Date): Date[] {
  const ordered = dateValue(start) <= dateValue(end) ? [start, end] : [end, start];
  const cursor = new Date(ordered[0].getFullYear(), ordered[0].getMonth(), ordered[0].getDate());
  const last = dateValue(ordered[1]);
  const dates: Date[] = [];

  while (dateValue(cursor) <= last) {
    dates.push(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

function mapAssignment(assignment: Assignment, mapSlot: (slot: ShiftSlot) => ShiftSlot): Assignment {
  const next: Assignment = {};
  if (assignment.day) {
    next.day = mapSlot(assignment.day);
  }
  if (assignment.night) {
    next.night = mapSlot(assignment.night);
  }
  return next;
}

export function fillRange(
  start: Date,
  end: Date,
  shift: Shift,
  today: Date,
  current: ScheduleAssignments,
): ScheduleAssignments {
  const next: Record<string, Assignment> = { ...current };

  for (const date of datesFromEarlier(start, end)) {
    if (!isSelectable(date, today)) {
      continue;
    }

    const key = dateKey(date);
    const existing = next[key]?.[shift];
    if (existing && existing.status !== "draft") {
      continue;
    }

    next[key] = { ...next[key], [shift]: { status: "draft" } };
  }

  return next;
}

export function createRequest(current: ScheduleAssignments): ScheduleAssignments {
  const next: Record<string, Assignment> = {};

  for (const [key, assignment] of Object.entries(current)) {
    next[key] = mapAssignment(assignment, (slot) =>
      slot.status === "draft" ? { ...slot, status: "requested" } : slot,
    );
  }

  return next;
}

export type StoredScheduleRequest = {
  status: ShiftStatus;
  createdByName: string;
  approvedByName: string | null;
  days: readonly { date: string; shift: Shift }[];
};

function draftAssignment(assignment: Assignment): Assignment | undefined {
  const next: Assignment = {};
  if (assignment.day?.status === "draft") {
    next.day = { status: "draft" };
  }
  if (assignment.night?.status === "draft") {
    next.night = { status: "draft" };
  }
  if (!next.day && !next.night) {
    return undefined;
  }
  return next;
}

export function assignmentsFromRequests(
  requests: readonly StoredScheduleRequest[],
  drafts: ScheduleAssignments,
): ScheduleAssignments {
  const next: Record<string, Assignment> = {};

  for (const [key, assignment] of Object.entries(drafts)) {
    const kept = draftAssignment(assignment);
    if (kept) {
      next[key] = kept;
    }
  }

  for (const request of requests) {
    if (request.status === "draft") {
      continue;
    }

    for (const day of request.days) {
      const current = next[day.date] ?? {};
      next[day.date] = {
        ...current,
        [day.shift]: {
          status: request.status,
          createdByName: request.createdByName,
          approvedByName: request.approvedByName,
        },
      };
    }
  }

  return next;
}

export function approveRequest(current: ScheduleAssignments): ScheduleAssignments {
  const next: Record<string, Assignment> = {};

  for (const [key, assignment] of Object.entries(current)) {
    next[key] = mapAssignment(assignment, (slot) =>
      slot.status === "requested" ? { ...slot, status: "approved" } : slot,
    );
  }

  return next;
}
