import { Link } from "@tanstack/react-router";
import { CarFrontIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { type DayButtonProps, type DayProps, type Modifiers } from "react-day-picker";
import { Calendar } from "../../components/ui/calendar";
import { ConfirmAlert } from "../../components/ui/confirm-alert";
import { PageTitle } from "../../components/ui/type";
import { alertMessages } from "../../messages/alert";
import { type CarsApi } from "../cars/api";
import { ShiftSwitch } from "../../components/shift-switch";
import { filledControlClassName, quietControlClassName } from "../../lib/interactive";
import { paths } from "../../routes/paths";
import { type ScheduleApi, type ScheduleRequest } from "./api";
import { scheduleMessages } from "./messages";
import {
  assignmentsFromRequests,
  dateFromKey,
  dateKey,
  fillRange,
  isSelectable,
  openMonths,
  type Assignment,
  type CalendarMonth,
  type ScheduleAssignments,
  type Shift,
  type ShiftSlot,
  type ShiftStatus,
} from "./selection";

type PaintedShift = {
  shift: Shift;
  status: ShiftStatus;
};

function modeClassName(pressed: boolean): string {
  return [
    "inline-flex min-h-touch items-center justify-center rounded-md border-0 px-3 font-sans text-body tracking-body",
    quietControlClassName,
    pressed ? "bg-secondary font-medium text-foreground" : "bg-transparent text-muted-foreground",
  ].join(" ");
}

function actionClassName(): string {
  return `inline-flex min-h-touch items-center justify-center rounded-md bg-primary px-4 font-sans text-body tracking-body text-primary-foreground ${filledControlClassName}`;
}

function quietActionClassName(): string {
  return `inline-flex min-h-touch items-center justify-center rounded-md border border-input bg-background px-4 font-sans text-body tracking-body text-foreground ${quietControlClassName}`;
}

export function assignmentClassName(assignment: PaintedShift | undefined): string {
  if (assignment?.status === "draft" && assignment.shift === "day") {
    return "bg-tile-blue";
  }
  if (assignment?.status === "draft" && assignment.shift === "night") {
    return "bg-tile-lilac";
  }
  if (assignment?.status === "requested" && assignment.shift === "day") {
    return "bg-tile-sage";
  }
  if (assignment?.status === "requested" && assignment.shift === "night") {
    return "bg-tile-rose";
  }
  if (assignment?.status === "approved" && assignment.shift === "day") {
    return "bg-approved-day";
  }
  if (assignment?.status === "approved" && assignment.shift === "night") {
    return "bg-approved-night";
  }
  return "bg-transparent";
}

function assignmentFromModifiers(modifiers: Modifiers): PaintedShift | undefined {
  const pairs: Array<[string, PaintedShift]> = [
    ["draftDay", { shift: "day", status: "draft" }],
    ["draftNight", { shift: "night", status: "draft" }],
    ["requestedDay", { shift: "day", status: "requested" }],
    ["requestedNight", { shift: "night", status: "requested" }],
    ["approvedDay", { shift: "day", status: "approved" }],
    ["approvedNight", { shift: "night", status: "approved" }],
  ];

  for (const [name, assignment] of pairs) {
    if (modifiers[name]) {
      return assignment;
    }
  }

  return undefined;
}

type PeriodHighlight = {
  periodIdByDate: Record<string, string>;
  datesByPeriod: Record<string, string[]>;
};

const periodHighlight = createContext<PeriodHighlight | null>(null);

function setPeriodState(id: string | null, state: "hover" | "press" | null) {
  for (const node of document.querySelectorAll<HTMLElement>("[data-period]")) {
    const match = id != null && node.getAttribute("data-period") === id;
    if (match && state) {
      node.setAttribute("data-period-state", state);
    } else {
      node.removeAttribute("data-period-state");
    }
  }
}

function periodShapeClass(dates: readonly string[], key: string): string {
  const index = dates.indexOf(key);
  if (index < 0) {
    return "rounded-xl";
  }

  const date = dateFromKey(key);
  const weekDay = (date.getDay() + 6) % 7;
  const previous = dateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1));
  const next = dateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1));
  const joinLeft = dates[index - 1] === previous && weekDay !== 0;
  const joinRight = dates[index + 1] === next && weekDay !== 6;
  if (joinLeft && joinRight) {
    return "z-0 -ml-px rounded-none";
  }
  if (joinLeft) {
    return "z-0 -ml-px rounded-l-none rounded-r-xl";
  }
  if (joinRight) {
    return "z-0 rounded-l-xl rounded-r-none";
  }
  return "rounded-xl";
}

function ScheduleDayButton({ day, modifiers, ...props }: DayButtonProps) {
  const highlight = useContext(periodHighlight);
  const key = dateKey(day.date);
  const periodId = highlight?.periodIdByDate[key];
  const periodDates = periodId ? highlight?.datesByPeriod[periodId] : undefined;
  const classes = [
    "flex min-h-touch w-full min-w-0 items-center justify-center border-0 p-0 font-sans",
    periodDates ? periodShapeClass(periodDates, key) : "rounded-lg",
    "cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[filter,transform] duration-150 ease-out motion-reduce:transition-none",
    "focus-visible:z-10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
    props.disabled
      ? "cursor-not-allowed text-muted-foreground"
      : periodId
        ? "text-foreground"
        : "text-foreground hover:brightness-[0.96] active:scale-[0.96] active:brightness-90 motion-reduce:active:scale-100",
    assignmentClassName(assignmentFromModifiers(modifiers)),
  ];

  if (modifiers.periodStart) {
    classes.push("ring-2", "ring-inset", "ring-foreground");
  }

  return (
    <button
      {...props}
      aria-label={scheduleMessages.dayLabel(day.date)}
      aria-pressed={modifiers.periodStart ? true : undefined}
      data-period={periodId}
      className={classes.join(" ")}
      onPointerEnter={(event) => {
        props.onPointerEnter?.(event);
        if (periodId) {
          setPeriodState(periodId, "hover");
        }
      }}
      onPointerLeave={(event) => {
        props.onPointerLeave?.(event);
        if (periodId) {
          setPeriodState(null, null);
        }
      }}
      onPointerDown={(event) => {
        props.onPointerDown?.(event);
        if (periodId) {
          setPeriodState(periodId, "press");
        }
      }}
      onPointerUp={(event) => {
        props.onPointerUp?.(event);
        if (periodId) {
          setPeriodState(periodId, "hover");
        }
      }}
    >
      {day.date.getDate()}
    </button>
  );
}

function requestIdAt(requests: readonly ScheduleRequest[], date: string, shift: Shift): string | undefined {
  return requests.find(
    (request) =>
      request.status !== "rejected" &&
      request.days.some((day) => day.date === date && day.shift === shift),
  )?.id;
}

function requestSummary(days: readonly { date: string; shift: Shift }[]) {
  const sorted = [...days].sort((left, right) => left.date.localeCompare(right.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) {
    return null;
  }

  const shift = first.shift;
  if (sorted.length === 1) {
    return {
      text: scheduleMessages.requestLine(dateFromKey(first.date), shift),
      shift,
    };
  }

  return {
    text: scheduleMessages.periodLine(dateFromKey(first.date), dateFromKey(last.date), shift),
    shift,
  };
}

function datesWith(assignments: ScheduleAssignments, status: ShiftStatus, shift: Shift): Date[] {
  return Object.entries(assignments)
    .filter(([, assignment]) => assignment[shift]?.status === status)
    .map(([key]) => dateFromKey(key));
}

function calendarModifiers(assignments: ScheduleAssignments, shifts: readonly Shift[]) {
  const include = (shift: Shift) => shifts.includes(shift);
  return {
    draftDay: include("day") ? datesWith(assignments, "draft", "day") : [],
    draftNight: include("night") ? datesWith(assignments, "draft", "night") : [],
    requestedDay: include("day") ? datesWith(assignments, "requested", "day") : [],
    requestedNight: include("night") ? datesWith(assignments, "requested", "night") : [],
    approvedDay: include("day") ? datesWith(assignments, "approved", "day") : [],
    approvedNight: include("night") ? datesWith(assignments, "approved", "night") : [],
  };
}

const overviewAssignments = createContext<ScheduleAssignments>({});
const overviewPerson = createContext("");

function shownSlot(slot: ShiftSlot | undefined, person: string): ShiftSlot | undefined {
  if (!slot || (person && slot.createdByName !== person)) {
    return undefined;
  }
  return slot;
}

function filterAssignments(source: ScheduleAssignments, person: string): ScheduleAssignments {
  if (!person) {
    return source;
  }

  const next: Record<string, Assignment> = {};
  for (const [key, assignment] of Object.entries(source)) {
    const day = shownSlot(assignment.day, person);
    const night = shownSlot(assignment.night, person);
    if (day || night) {
      next[key] = { ...(day ? { day } : {}), ...(night ? { night } : {}) };
    }
  }
  return next;
}

function weekdayLabel(date: Date): string {
  return scheduleMessages.weekdays[(date.getDay() + 6) % 7] ?? scheduleMessages.weekdays[0];
}

function OverviewDay({ day, modifiers, children, className, ...props }: DayProps) {
  const assignment = useContext(overviewAssignments)[day.isoDate];
  const person = useContext(overviewPerson);
  const daySlot = shownSlot(assignment?.day, person);
  const nightSlot = shownSlot(assignment?.night, person);
  const dayApproved = daySlot?.status === "approved";
  const nightApproved = nightSlot?.status === "approved";
  const pending = daySlot?.status === "requested" || nightSlot?.status === "requested";
  const marked = dayApproved || nightApproved;
  const circle = [
    "relative flex size-8 items-center justify-center rounded-full text-[0.8rem] leading-none tabular-nums",
    pending
      ? "bg-overview-pending text-foreground"
      : dayApproved && nightApproved
        ? "bg-secondary text-foreground ring-1 ring-border"
        : dayApproved
          ? "bg-approved-day/40 text-foreground"
          : nightApproved
            ? "bg-approved-night/40 text-foreground"
            : modifiers.outside
              ? "text-muted-foreground"
              : "text-foreground",
  ].join(" ");

  return (
    <td {...props} className={["p-0 text-center align-middle", className].filter(Boolean).join(" ")}>
      <span className="flex h-10 w-full items-center justify-center">
        <span className={circle}>
          {children}
          {marked ? (
            <span className="absolute inset-x-0 bottom-0.5 flex items-center justify-center gap-0.5">
              {dayApproved ? <span data-shift-dot="day" className="size-1 rounded-full bg-approved-day" /> : null}
              {nightApproved ? <span data-shift-dot="night" className="size-1 rounded-full bg-approved-night" /> : null}
            </span>
          ) : null}
        </span>
      </span>
    </td>
  );
}

function visibleAssignments(requests: readonly ScheduleRequest[], drafts: ScheduleAssignments) {
  return assignmentsFromRequests(
    requests.flatMap((request) => {
      if (request.status === "rejected") {
        return [];
      }

      return [
        {
          status: request.status,
          createdByName: request.createdBy.name,
          approvedByName: request.approvedBy?.name ?? null,
          days: request.days,
        },
      ];
    }),
    drafts,
  );
}

type DraftGroup = {
  id: string;
  days: Record<string, Shift>;
};

function periodsForShift(
  groups: readonly DraftGroup[],
  requests: readonly ScheduleRequest[],
  shift: Shift,
): { periodIdByDate: Record<string, string>; datesByPeriod: Record<string, string[]> } {
  const periodIdByDate: Record<string, string> = {};
  const datesByPeriod: Record<string, string[]> = {};

  for (const group of groups) {
    const dates = Object.entries(group.days)
      .filter(([, groupShift]) => groupShift === shift)
      .map(([date]) => date)
      .sort();
    if (dates.length < 2) {
      continue;
    }
    datesByPeriod[group.id] = dates;
    for (const date of dates) {
      periodIdByDate[date] = group.id;
    }
  }

  for (const request of requests) {
    if (request.status === "rejected") {
      continue;
    }
    const dates = request.days
      .filter((day) => day.shift === shift)
      .map((day) => day.date)
      .sort();
    if (dates.length < 2) {
      continue;
    }
    datesByPeriod[request.id] = dates;
    for (const date of dates) {
      if (!periodIdByDate[date]) {
        periodIdByDate[date] = request.id;
      }
    }
  }

  return { periodIdByDate, datesByPeriod };
}

function assignmentsFromGroups(groups: readonly DraftGroup[]): ScheduleAssignments {
  const drafts: Record<string, Assignment> = {};
  for (const group of groups) {
    for (const [date, groupShift] of Object.entries(group.days)) {
      drafts[date] = {
        ...drafts[date],
        [groupShift]: { status: "draft" },
      };
    }
  }
  return drafts;
}

function orderedDates(start: Date, end: Date): Date[] {
  const forward = start.getTime() <= end.getTime();
  const from = forward ? start : end;
  const to = forward ? end : start;
  const dates: Date[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const last = to.getTime();

  while (cursor.getTime() <= last) {
    dates.push(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

function requestDays(group: DraftGroup) {
  return Object.entries(group.days)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, groupShift]) => ({ date, shift: groupShift }));
}

function daysFromRequest(request: ScheduleRequest): Record<string, Shift> {
  const days: Record<string, Shift> = {};
  for (const day of request.days) {
    days[day.date] = day.shift;
  }
  return days;
}

function canEditRequest(request: ScheduleRequest, canApprove: boolean, currentUserId: string): boolean {
  if (request.status === "rejected") {
    return false;
  }

  return canApprove || request.createdBy.id === currentUserId;
}

function requestsWithout(requests: readonly ScheduleRequest[], requestId: string | null) {
  if (!requestId) {
    return requests;
  }

  return requests.filter((request) => request.id !== requestId);
}

function mergeAssignments(left: ScheduleAssignments, right: ScheduleAssignments): ScheduleAssignments {
  const next: Record<string, Assignment> = { ...left };
  for (const [key, assignment] of Object.entries(right)) {
    next[key] = { ...next[key], ...assignment };
  }
  return next;
}

const monthMinWidth = 7 * 44;
const overviewWidth = 7 * 40 + 16;
const bandGap = 16;

export function scheduleMonthCount(width: number): number {
  if (width < 640) {
    return 1;
  }

  const monthsWidth = width - overviewWidth - bandGap;
  const count = Math.floor((monthsWidth + bandGap) / (monthMinWidth + bandGap));
  return Math.min(3, Math.max(1, count));
}

export function SchedulePage({
  today,
  api,
  carsApi,
  canApprove,
  currentUserId,
  carId,
}: {
  today: Date;
  api: ScheduleApi;
  carsApi: CarsApi;
  canApprove: boolean;
  currentUserId: string;
  carId: string;
}) {
  const months = openMonths(today);
  const [visibleMonth, setVisibleMonth] = useState<CalendarMonth>(months[0]);
  const bandRef = useRef<HTMLDivElement>(null);
  const [monthCount, setMonthCount] = useState(1);
  const [shift, setShift] = useState<Shift>("day");
  const [period, setPeriod] = useState(false);
  const [rangeStartKey, setRangeStartKey] = useState<string | null>(null);
  const [serverRequests, setServerRequests] = useState<ScheduleRequest[]>([]);
  const [groups, setGroups] = useState<DraftGroup[]>([]);
  const [saving, setSaving] = useState(false);
  const selectedCarId = carId;
  const [selectedPlate, setSelectedPlate] = useState<string | null>(null);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [person, setPerson] = useState("");
  const [requestTab, setRequestTab] = useState<"pending" | "approved">("pending");
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [editingDays, setEditingDays] = useState<Record<string, Shift>>({});
  const [confirm, setConfirm] = useState<
    | { kind: "delete"; requestId: string }
    | { kind: "save"; requestId: string }
    | null
  >(null);
  const loadId = useRef(0);
  const requestItems = useRef<Record<string, HTMLLIElement | null>>({});
  const drafts = assignmentsFromGroups(groups);
  const editingDrafts = assignmentsFromGroups(
    editingRequestId ? [{ id: editingRequestId, days: editingDays }] : [],
  );
  const paintedRequests = requestsWithout(serverRequests, editingRequestId);
  const assignments = visibleAssignments(paintedRequests, mergeAssignments(drafts, editingDrafts));
  const people = useMemo(() => {
    const names = new Set<string>();
    for (const request of serverRequests) {
      if (request.status !== "rejected") {
        names.add(request.createdBy.name);
      }
    }
    return [...names].sort((left, right) => left.localeCompare(right, "ru"));
  }, [serverRequests]);
  const painted = filterAssignments(assignments, person);
  const periods = useMemo(
    () =>
      periodsForShift(
        person ? [] : editingRequestId ? [...groups, { id: editingRequestId, days: editingDays }] : groups,
        person
          ? paintedRequests.filter((request) => request.createdBy.name === person)
          : paintedRequests,
        shift,
      ),
    [editingDays, editingRequestId, groups, paintedRequests, person, shift],
  );
  const periodValue = useMemo((): PeriodHighlight => periods, [periods]);
  const hasDraft = Object.keys(drafts).length > 0;
  function showAdjacentMonth(offset: number) {
    const next = new Date(visibleMonth.year, visibleMonth.monthIndex + offset, 1);
    setVisibleMonth({ year: next.getFullYear(), monthIndex: next.getMonth() });
  }

  useEffect(() => {
    if (person && !people.includes(person)) {
      setPerson("");
    }
  }, [person, people]);

  useEffect(() => {
    const node = bandRef.current;
    if (!node || typeof ResizeObserver === "undefined") {
      return;
    }

    const apply = (width: number) => {
      const next = scheduleMonthCount(width);
      setMonthCount((current) => (current === next ? current : next));
    };

    apply(node.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      apply(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!selectedCarId) {
      setSelectedPlate(null);
      setSelectedPhotoUrl(null);
      return;
    }

    let active = true;
    let created: string | null = null;
    void (async () => {
      const cars = await carsApi.list();
      const car = cars.find((item) => item.id === selectedCarId);
      if (!active) {
        return;
      }
      setSelectedPlate(car?.plate ?? null);
      if (!car?.hasPhoto) {
        setSelectedPhotoUrl(null);
        return;
      }
      const blob = await carsApi.readPhoto(car.id);
      if (!blob || !active) {
        return;
      }
      created = URL.createObjectURL(blob);
      setSelectedPhotoUrl(created);
    })();

    return () => {
      active = false;
      if (created) {
        URL.revokeObjectURL(created);
      }
    };
  }, [carsApi, selectedCarId]);

  useEffect(() => {
    const id = loadId.current + 1;
    loadId.current = id;
    setServerRequests([]);
    setGroups([]);
    setRangeStartKey(null);
    setPeriod(false);
    setSelectedRequestId(null);
    setEditingRequestId(null);
    setEditingDays({});
    setConfirm(null);

    if (!selectedCarId) {
      return;
    }

    let active = true;
    void api
      .load(selectedCarId)
      .then((loaded) => {
        if (active && loadId.current === id) {
          setServerRequests(loaded);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api, selectedCarId]);

  useEffect(() => {
    if (!selectedRequestId) {
      return;
    }
    const item = requestItems.current[selectedRequestId];
    if (item && typeof item.scrollIntoView === "function") {
      item.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selectedRequestId]);

  function togglePeriod() {
    if (period) {
      setRangeStartKey(null);
      setPeriod(false);
      return;
    }

    setPeriod(true);
  }

  function selectDay(date: Date) {
    if (!isSelectable(date, today)) {
      return;
    }

    const key = dateKey(date);
    const existing = assignments[key]?.[shift];
    const requestId = requestIdAt(paintedRequests, key, shift);
    setSelectedRequestId(requestId ?? editingRequestId);
    if (existing && existing.status !== "draft") {
      return;
    }

    if (period) {
      if (rangeStartKey == null) {
        setRangeStartKey(key);
        return;
      }

      const filled = fillRange(
        dateFromKey(rangeStartKey),
        date,
        shift,
        today,
        visibleAssignments(paintedRequests, mergeAssignments(assignmentsFromGroups(groups), editingDrafts)),
      );
      const days: Record<string, Shift> = {};
      for (const rangeDate of orderedDates(dateFromKey(rangeStartKey), date)) {
        if (!isSelectable(rangeDate, today)) {
          continue;
        }
        const rangeKey = dateKey(rangeDate);
        const slot = filled[rangeKey]?.[shift];
        if (slot?.status === "draft") {
          days[rangeKey] = shift;
        }
      }

      if (Object.keys(days).length > 0) {
        if (editingRequestId) {
          setEditingDays((current) => ({ ...current, ...days }));
        } else {
          setGroups((current) => {
            const kept = current
              .map((group) => {
                const nextDays = { ...group.days };
                for (const [dayKey, dayShift] of Object.entries(days)) {
                  if (nextDays[dayKey] === dayShift) {
                    delete nextDays[dayKey];
                  }
                }
                return { ...group, days: nextDays };
              })
              .filter((group) => Object.keys(group.days).length > 0);
            return [...kept, { id: crypto.randomUUID(), days }];
          });
        }
      }
      setRangeStartKey(null);
      setPeriod(false);
      return;
    }

    if (editingRequestId) {
      setEditingDays((current) => {
        if (current[key] === shift) {
          const nextDays = { ...current };
          delete nextDays[key];
          return nextDays;
        }

        return { ...current, [key]: shift };
      });
      return;
    }

    setGroups((current) => {
      const visible = visibleAssignments(serverRequests, assignmentsFromGroups(current))[key]?.[shift];
      if (visible && visible.status !== "draft") {
        return current;
      }

      const owner = current.find((group) => group.days[key] === shift);
      if (owner) {
        if (Object.keys(owner.days).length > 1) {
          return current.filter((group) => group.id !== owner.id);
        }
        return current
          .map((group) => {
            if (group.id !== owner.id) {
              return group;
            }
            const nextDays = { ...group.days };
            delete nextDays[key];
            return { ...group, days: nextDays };
          })
          .filter((group) => Object.keys(group.days).length > 0);
      }

      return [...current, { id: crypto.randomUUID(), days: { [key]: shift } }];
    });
  }

  async function reloadRequests(id: number) {
    if (!selectedCarId) {
      return;
    }
    const loaded = await api.load(selectedCarId).catch(() => null);
    if (loaded && loadId.current === id) {
      setServerRequests(loaded);
    }
  }

  function startEdit(request: ScheduleRequest) {
    if (request.hasReport) {
      setConfirm({ kind: "save", requestId: request.id });
      return;
    }

    setEditingRequestId(request.id);
    setEditingDays(daysFromRequest(request));
    setSelectedRequestId(request.id);
    setRangeStartKey(null);
    setPeriod(false);
  }

  function cancelEdit() {
    setEditingRequestId(null);
    setEditingDays({});
    setRangeStartKey(null);
    setPeriod(false);
  }

  async function submitRequest() {
    const carId = selectedCarId;
    const pending = groups.filter((group) => Object.keys(group.days).length > 0);
    if (!carId || pending.length === 0 || saving || editingRequestId) {
      return;
    }

    const id = loadId.current + 1;
    loadId.current = id;
    setSaving(true);
    const created: ScheduleRequest[] = [];
    const createdGroupIds: string[] = [];
    try {
      for (const group of pending) {
        created.push(await api.create(carId, requestDays(group)));
        createdGroupIds.push(group.id);
      }

      if (loadId.current !== id) {
        return;
      }

      setServerRequests((current) => [...current, ...created]);
      setGroups((current) => current.filter((group) => !createdGroupIds.includes(group.id)));
      setRangeStartKey(null);
      setPeriod(false);
    } catch {
      if (created.length > 0 && loadId.current === id) {
        setServerRequests((current) => [...current, ...created]);
        setGroups((current) => current.filter((group) => !createdGroupIds.includes(group.id)));
      }
      await reloadRequests(id);
    } finally {
      if (loadId.current === id) {
        setSaving(false);
      }
    }
  }

  async function saveEdit() {
    if (!editingRequestId || saving) {
      return;
    }

    const days = Object.entries(editingDays)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, dayShift]) => ({ date, shift: dayShift }));
    if (days.length === 0) {
      return;
    }

    const id = loadId.current + 1;
    loadId.current = id;
    setSaving(true);
    try {
      const updated = await api.update(editingRequestId, days);
      if (loadId.current === id) {
        setServerRequests((current) => current.map((request) => (request.id === updated.id ? updated : request)));
        setGroups((current) =>
          current
            .map((group) => {
              const nextDays = { ...group.days };
              for (const day of updated.days) {
                if (nextDays[day.date] === day.shift) {
                  delete nextDays[day.date];
                }
              }
              return { ...group, days: nextDays };
            })
            .filter((group) => Object.keys(group.days).length > 0),
        );
        setEditingRequestId(null);
        setEditingDays({});
        setRequestTab("pending");
      }
    } catch {
      await reloadRequests(id);
    } finally {
      if (loadId.current === id) {
        setSaving(false);
      }
    }
  }

  async function changeRequest(requestId: string, action: "approve" | "reject" | "remove") {
    if (saving) {
      return;
    }

    const id = loadId.current + 1;
    loadId.current = id;
    setSaving(true);
    try {
      if (action === "remove") {
        await api.remove(requestId);
        if (loadId.current === id) {
          setServerRequests((current) => current.filter((request) => request.id !== requestId));
          if (editingRequestId === requestId) {
            setEditingRequestId(null);
            setEditingDays({});
          }
        }
        return;
      }

      const updated = action === "approve" ? await api.approve(requestId) : await api.reject(requestId);
      if (loadId.current === id) {
        setServerRequests((current) => current.map((request) => (request.id === updated.id ? updated : request)));
        if (action === "reject" && editingRequestId === requestId) {
          setEditingRequestId(null);
          setEditingDays({});
        }
      }
    } catch {
      await reloadRequests(id);
    } finally {
      if (loadId.current === id) {
        setSaving(false);
      }
    }
  }

  return (
    <section className="flex w-full flex-col font-sans">
      <div className="flex max-w-full items-center gap-2">
        <Link
          to={paths.schedule}
          activeOptions={{ exact: true }}
          aria-label={scheduleMessages.back}
          className={`inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-md text-foreground ${quietControlClassName}`}
        >
          <ChevronLeftIcon className="size-5" aria-hidden />
        </Link>
        {selectedPlate ? (
          <>
            <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
              {selectedPhotoUrl ? (
                <img src={selectedPhotoUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center">
                  <CarFrontIcon className="size-5 text-muted-foreground/70" aria-hidden />
                </span>
              )}
            </span>
            <PageTitle className="min-w-0 truncate">{scheduleMessages.titleForCar(selectedPlate)}</PageTitle>
          </>
        ) : (
          <PageTitle className="min-w-0 truncate">{scheduleMessages.title}</PageTitle>
        )}
      </div>
      <div className="mt-6 flex w-full flex-col gap-5">
        <div className="flex w-full flex-col gap-5">
          <div
            ref={bandRef}
            className="flex w-full min-w-0 flex-col gap-3 rounded-2xl border border-border bg-muted p-2 sm:p-3"
          >
            <div className="flex w-full min-w-0 max-w-full flex-row flex-nowrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-2 py-2 shadow-sm sm:px-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <ShiftSwitch
                  value={shift}
                  onChange={setShift}
                  dayLabel={scheduleMessages.day}
                  nightLabel={scheduleMessages.night}
                />
                <button type="button" aria-pressed={period} className={modeClassName(period)} onClick={togglePeriod}>
                  {scheduleMessages.period}
                </button>
                <label className="flex min-w-0 items-center gap-2">
                  <span aria-hidden="true" className="shrink-0 text-sm font-medium text-foreground">
                    {scheduleMessages.people}
                  </span>
                  <select
                    aria-label={scheduleMessages.people}
                    value={person}
                    onChange={(event) => setPerson(event.target.value)}
                    className={`min-h-touch w-full min-w-36 rounded-md border border-input bg-background px-3 font-sans text-body text-foreground sm:w-auto ${quietControlClassName}`}
                  >
                    <option value="">{scheduleMessages.allPeople}</option>
                    {people.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {editingRequestId ? (
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    className={quietActionClassName()}
                    disabled={saving}
                    onClick={cancelEdit}
                  >
                    {scheduleMessages.cancel}
                  </button>
                  <button
                    type="button"
                    className={actionClassName()}
                    disabled={saving || Object.keys(editingDays).length === 0}
                    onClick={() => setConfirm({ kind: "save", requestId: editingRequestId })}
                  >
                    {scheduleMessages.save}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={scheduleMessages.createRequest}
                  className={`${actionClassName()} min-w-0 max-w-full shrink sm:shrink-0`}
                  disabled={!hasDraft || saving}
                  onClick={() => void submitRequest()}
                >
                  <span className="sm:hidden">{scheduleMessages.createRequestShort}</span>
                  <span className="hidden sm:inline">{scheduleMessages.createRequest}</span>
                </button>
              )}
            </div>
            <div className="flex w-full min-w-0 flex-col items-start gap-3 sm:flex-row sm:flex-nowrap">
            <div className="flex w-full min-w-0 flex-1 flex-col">
              <periodHighlight.Provider value={periodValue}>
                <Calendar
                  numberOfMonths={monthCount}
                  className="min-w-0 flex-1 bg-transparent p-0 shadow-none [--cell-size:var(--spacing-touch)]"
                  showOutsideDays={monthCount === 1}
                  hideWeekdays
                  weekStartsOn={1}
                  month={new Date(visibleMonth.year, visibleMonth.monthIndex, 1)}
                  onMonthChange={(month) => {
                    setVisibleMonth({ year: month.getFullYear(), monthIndex: month.getMonth() });
                  }}
                  disabled={(date) => !isSelectable(date, today)}
                  onDayClick={selectDay}
                  labels={{
                    labelPrevious: () => scheduleMessages.previousMonth,
                    labelNext: () => scheduleMessages.nextMonth,
                    labelGrid: (date) => scheduleMessages.monthLabel(date.getFullYear(), date.getMonth()),
                  }}
                  formatters={{
                    formatCaption: (month) => scheduleMessages.monthLabel(month.getFullYear(), month.getMonth()),
                  }}
                  modifiers={{
                    ...calendarModifiers(painted, [shift]),
                    periodStart: rangeStartKey ? [dateFromKey(rangeStartKey)] : [],
                  }}
                  classNames={{
                    root: "w-full min-w-0 flex-1",
                    months: "flex w-full min-w-0 flex-row gap-3",
                    month: "flex min-w-0 flex-1 flex-col gap-2 rounded-xl bg-background px-2 py-2 sm:px-3",
                    month_caption: "flex h-touch w-full items-center justify-center px-1",
                    caption_label: "font-medium text-foreground",
                    month_grid: "w-full",
                    week: "mt-1 grid w-full grid-cols-7",
                    day: "w-full min-w-0 p-0 text-center [&_button]:h-full [&_button]:w-full",
                    nav: "hidden",
                  }}
                  components={{
                    DayButton: ScheduleDayButton,
                    Nav: () => <></>,
                    MonthCaption: ({ calendarMonth, displayIndex, children: _children, ...captionProps }) => {
                      const label = scheduleMessages.monthLabel(
                        calendarMonth.date.getFullYear(),
                        calendarMonth.date.getMonth(),
                      );
                      return (
                        <div {...captionProps} className="flex h-touch w-full items-center">
                          {displayIndex === 0 ? (
                            <button
                              type="button"
                              className={`inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-md text-foreground ${quietControlClassName}`}
                              aria-label={scheduleMessages.previousMonth}
                              onClick={() => showAdjacentMonth(-1)}
                            >
                              <ChevronLeftIcon aria-hidden="true" className="size-5" />
                            </button>
                          ) : (
                            <span className="min-w-touch shrink-0" aria-hidden="true" />
                          )}
                          <p className="min-w-0 flex-1 text-center font-medium text-foreground">{label}</p>
                          {displayIndex === monthCount - 1 ? (
                            <button
                              type="button"
                              className={`inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-md text-foreground ${quietControlClassName}`}
                              aria-label={scheduleMessages.nextMonth}
                              onClick={() => showAdjacentMonth(1)}
                            >
                              <ChevronRightIcon aria-hidden="true" className="size-5" />
                            </button>
                          ) : (
                            <span className="min-w-touch shrink-0" aria-hidden="true" />
                          )}
                        </div>
                      );
                    },
                  }}
                />
              </periodHighlight.Provider>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none w-full min-w-0 self-stretch rounded-xl bg-background px-2 py-2.5 sm:w-fit sm:shrink-0"
            >
              <overviewAssignments.Provider value={assignments}>
                <overviewPerson.Provider value={person}>
                <Calendar
                  hideNavigation
                  className="w-full min-w-0 bg-transparent p-0 shadow-none [--cell-size:2.5rem] sm:w-fit sm:shrink-0"
                  showOutsideDays
                  weekStartsOn={1}
                  today={today}
                  month={new Date(visibleMonth.year, visibleMonth.monthIndex, 1)}
                  formatters={{
                    formatCaption: (month) => scheduleMessages.monthLabel(month.getFullYear(), month.getMonth()),
                    formatWeekdayName: weekdayLabel,
                  }}
                  classNames={{
                    root: "w-full min-w-0 sm:w-fit",
                    months: "flex w-full min-w-0 flex-col gap-2",
                    month: "flex w-full min-w-0 flex-col gap-1",
                    month_grid: "flex w-full flex-col",
                    weekdays: "grid w-full grid-cols-7",
                    weekday: "flex w-full items-center justify-center pb-1 text-[0.65rem] font-medium text-muted-foreground",
                    week: "mt-0.5 grid w-full grid-cols-7",
                    day: "w-full min-w-0 p-0 text-center align-middle",
                    today: "bg-transparent",
                    outside: "bg-transparent",
                    nav: "hidden",
                    month_caption: "flex w-full items-center justify-center px-1 pb-1",
                  }}
                  components={{
                    Day: OverviewDay,
                    Nav: () => <></>,
                    MonthCaption: ({ calendarMonth, children: _children, ...captionProps }) => (
                      <div {...captionProps} className="flex w-full items-center justify-center px-1 pb-1">
                        <p className="text-center font-medium text-foreground">
                          {scheduleMessages.monthLabel(
                            calendarMonth.date.getFullYear(),
                            calendarMonth.date.getMonth(),
                          )}
                        </p>
                      </div>
                    ),
                  }}
                />
                </overviewPerson.Provider>
              </overviewAssignments.Provider>
            </div>
            </div>
          </div>
          <div role="tablist" aria-label={scheduleMessages.requests} className="flex w-full gap-1 rounded-xl bg-muted p-1 sm:w-fit">
            <button
              type="button"
              role="tab"
              aria-selected={requestTab === "pending"}
              className={[
                "inline-flex min-h-touch flex-1 items-center justify-center rounded-lg px-4 font-sans text-body sm:flex-none",
                requestTab === "pending" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground",
              ].join(" ")}
              onClick={() => setRequestTab("pending")}
            >
              {scheduleMessages.pendingTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={requestTab === "approved"}
              className={[
                "inline-flex min-h-touch flex-1 items-center justify-center rounded-lg px-4 font-sans text-body sm:flex-none",
                requestTab === "approved" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground",
              ].join(" ")}
              onClick={() => setRequestTab("approved")}
            >
              {scheduleMessages.approvedTab}
            </button>
          </div>
        <ul aria-label={scheduleMessages.requests} className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {serverRequests.map((request) => {
            const summary = requestSummary(request.days);
            const inTab = requestTab === "approved" ? request.status === "approved" : request.status !== "approved";
            if (!summary || summary.shift !== shift || !inTab) {
              return null;
            }
            const selected = request.id === selectedRequestId;
            return (
            <li
              key={request.id}
              ref={(node) => {
                requestItems.current[request.id] = node;
              }}
              aria-current={selected ? "true" : undefined}
              className={[
                "flex flex-col gap-3 rounded-xl border border-border p-3 font-sans text-foreground",
                selected ? "bg-accent" : "bg-card",
              ].join(" ")}
            >
              {summary ? (
                <p
                  className={`rounded-lg px-3 py-2 ${
                    request.status === "rejected"
                      ? "text-muted-foreground"
                      : assignmentClassName({ shift: summary.shift, status: request.status })
                  }`}
                >
                  {summary.text}
                </p>
              ) : null}
              <p>
                {scheduleMessages.peopleLine(
                  request.createdBy.name,
                  request.approvedBy?.name ?? null,
                  request.rejectedBy?.name ?? null,
                )}
              </p>
              <div className="flex flex-wrap gap-2">
                {canApprove ? (
                  <button
                    type="button"
                    className={actionClassName()}
                    disabled={saving || request.status !== "requested" || editingRequestId != null}
                    onClick={() => void changeRequest(request.id, "approve")}
                  >
                    {scheduleMessages.confirm}
                  </button>
                ) : null}
                <button
                  type="button"
                  className={quietActionClassName()}
                  disabled={saving || request.status === "rejected" || editingRequestId === request.id}
                  onClick={() => void changeRequest(request.id, "reject")}
                >
                  {scheduleMessages.reject}
                </button>
                {canEditRequest(request, canApprove, currentUserId) ? (
                  <button
                    type="button"
                    className={quietActionClassName()}
                    disabled={saving || editingRequestId != null}
                    onClick={() => startEdit(request)}
                  >
                    {scheduleMessages.edit}
                  </button>
                ) : null}
                <button
                  type="button"
                  className={quietActionClassName()}
                  disabled={saving}
                  onClick={() => setConfirm({ kind: "delete", requestId: request.id })}
                >
                  {scheduleMessages.remove}
                </button>
              </div>
            </li>
            );
          })}
        </ul>
        </div>
      </div>
      {confirm ? (
        <ConfirmAlert
          open
          title={confirm.kind === "delete" ? scheduleMessages.deleteConfirm : scheduleMessages.saveConfirm}
          description={
            serverRequests.find((request) => request.id === confirm.requestId)?.hasReport
              ? scheduleMessages.reportBlocksChange
              : confirm.kind === "delete"
                ? scheduleMessages.deleteConfirm
                : scheduleMessages.saveConfirm
          }
          cancelLabel={alertMessages.cancel}
          confirmLabel={scheduleMessages.confirm}
          confirmDisabled={
            saving || serverRequests.find((request) => request.id === confirm.requestId)?.hasReport === true
          }
          confirmVariant={confirm.kind === "delete" ? "destructive" : "default"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const current = confirm;
            const request = serverRequests.find((item) => item.id === current.requestId);
            if (!request || request.hasReport) {
              return;
            }
            setConfirm(null);
            if (current.kind === "delete") {
              void changeRequest(current.requestId, "remove");
              return;
            }
            void saveEdit();
          }}
        />
      ) : null}
    </section>
  );
}
