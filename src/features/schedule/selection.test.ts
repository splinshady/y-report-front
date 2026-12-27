import { describe, expect, it } from "vitest";
import {
  approveRequest,
  assignmentsFromRequests,
  createRequest,
  dateKey,
  fillRange,
  isSelectable,
  openMonths,
} from "./selection";

const today = new Date(2026, 10, 25);

describe("selection", () => {
  it("открывает прошедшие даты, 25–30 ноября и декабрь, но не январь", () => {
    expect(isSelectable(new Date(2026, 9, 31), today)).toBe(true);
    expect(isSelectable(new Date(2025, 0, 1), today)).toBe(true);
    expect(isSelectable(new Date(2026, 10, 24), today)).toBe(true);

    for (let day = 25; day <= 30; day += 1) {
      expect(isSelectable(new Date(2026, 10, day), today)).toBe(true);
    }

    for (let day = 1; day <= 31; day += 1) {
      expect(isSelectable(new Date(2026, 11, day), today)).toBe(true);
    }

    expect(isSelectable(new Date(2027, 0, 1), today)).toBe(false);
  });

  it("сравнивает календарные даты, а не время суток", () => {
    const todayLate = new Date(2026, 10, 25, 23, 30);

    expect(isSelectable(new Date(2026, 10, 25, 0, 15), todayLate)).toBe(true);
    expect(isSelectable(new Date(2026, 10, 24, 23, 59), todayLate)).toBe(true);
    expect(isSelectable(new Date(2026, 11, 31, 23, 59), todayLate)).toBe(true);
    expect(isSelectable(new Date(2027, 0, 1, 0, 1), todayLate)).toBe(false);
  });

  it("открывает месяц сегодня и следующий", () => {
    expect(openMonths(new Date(2026, 10, 25, 21))).toEqual([
      { year: 2026, monthIndex: 10 },
      { year: 2026, monthIndex: 11 },
    ]);
    expect(openMonths(new Date(2026, 11, 31))).toEqual([
      { year: 2026, monthIndex: 11 },
      { year: 2027, monthIndex: 0 },
    ]);
    expect(isSelectable(new Date(2027, 0, 31), new Date(2026, 11, 31))).toBe(true);
    expect(isSelectable(new Date(2027, 1, 1), new Date(2026, 11, 31))).toBe(false);
  });

  it("fillRange пропускает дни вне окна и не меняет вход", () => {
    const outside = dateKey(new Date(2027, 0, 1));
    const outsideEntry = { night: { status: "draft" as const } };
    const current = { [outside]: outsideEntry };
    const next = fillRange(new Date(2026, 9, 31), new Date(2027, 0, 2), "day", today, current);

    expect(next).not.toBe(current);
    expect(current).toEqual({ [outside]: outsideEntry });
    expect(next[outside]).toEqual(outsideEntry);
    expect(next[dateKey(new Date(2026, 9, 31))]).toEqual({ day: { status: "draft" } });
    expect(next[dateKey(new Date(2026, 10, 24))]).toEqual({ day: { status: "draft" } });
    expect(next[dateKey(new Date(2026, 10, 25))]).toEqual({ day: { status: "draft" } });
    expect(next[dateKey(new Date(2026, 11, 31))]).toEqual({ day: { status: "draft" } });
    expect(next[dateKey(new Date(2027, 0, 1))]).toEqual(outsideEntry);
    expect(next[dateKey(new Date(2027, 0, 2))]).toBeUndefined();
  });

  it("обратный порядок заполняет от ранней даты к поздней", () => {
    const next = fillRange(new Date(2026, 11, 2), new Date(2026, 10, 30), "night", today, {});

    expect(Object.keys(next)).toEqual([
      dateKey(new Date(2026, 10, 30)),
      dateKey(new Date(2026, 11, 1)),
      dateKey(new Date(2026, 11, 2)),
    ]);
    expect(Object.values(next)).toEqual([
      { night: { status: "draft" } },
      { night: { status: "draft" } },
      { night: { status: "draft" } },
    ]);
  });

  it("период добавляет активную смену и не снимает другую", () => {
    const draftKey = dateKey(new Date(2026, 10, 26));
    const requestedNightKey = dateKey(new Date(2026, 10, 27));
    const requestedDayKey = dateKey(new Date(2026, 10, 28));
    const current = {
      [draftKey]: { day: { status: "draft" as const } },
      [requestedNightKey]: { night: { status: "requested" as const } },
      [requestedDayKey]: { day: { status: "requested" as const } },
    };
    const nights = fillRange(new Date(2026, 10, 26), new Date(2026, 10, 28), "night", today, current);

    expect(nights[draftKey]).toEqual({
      day: { status: "draft" },
      night: { status: "draft" },
    });
    expect(nights[requestedNightKey]).toEqual({ night: { status: "requested" } });
    expect(nights[requestedDayKey]).toEqual({
      day: { status: "requested" },
      night: { status: "draft" },
    });
    expect(current[draftKey]).toEqual({ day: { status: "draft" } });

    const days = fillRange(new Date(2026, 10, 26), new Date(2026, 10, 28), "day", today, nights);
    expect(days[requestedDayKey]).toEqual({
      day: { status: "requested" },
      night: { status: "draft" },
    });
    expect(days[requestedNightKey]).toEqual({
      day: { status: "draft" },
      night: { status: "requested" },
    });
    expect(days[draftKey]?.day).toEqual({ status: "draft" });
  });

  it("создание переводит черновик в запрос и оставляет утверждённый", () => {
    const draftKey = dateKey(new Date(2026, 10, 25));
    const approvedKey = dateKey(new Date(2026, 10, 26));
    const current = {
      [draftKey]: {
        day: { status: "draft" as const },
        night: { status: "draft" as const },
      },
      [approvedKey]: { night: { status: "approved" as const } },
    };
    const next = createRequest(current);

    expect(next).not.toBe(current);
    expect(next[draftKey]).toEqual({
      day: { status: "requested" },
      night: { status: "requested" },
    });
    expect(next[approvedKey]).toEqual({ night: { status: "approved" } });
    expect(current[draftKey].day?.status).toBe("draft");
    expect(current[draftKey].night?.status).toBe("draft");
  });

  it("заявка перекрывает черновик той же смены и оставляет другую", () => {
    const savedKey = dateKey(new Date(2026, 10, 25));
    const draftKey = dateKey(new Date(2026, 10, 26));
    const next = assignmentsFromRequests(
      [
        {
          status: "approved",
          createdByName: "Анна",
          approvedByName: "Борис",
          days: [{ date: savedKey, shift: "day" }],
        },
      ],
      {
        [savedKey]: {
          day: { status: "draft" },
          night: { status: "draft" },
        },
        [draftKey]: { night: { status: "draft" } },
      },
    );

    expect(next[savedKey]).toEqual({
      day: {
        status: "approved",
        createdByName: "Анна",
        approvedByName: "Борис",
      },
      night: { status: "draft" },
    });
    expect(next[draftKey]).toEqual({ night: { status: "draft" } });
  });

  it("утверждение переводит запрос и не трогает черновик", () => {
    const requestedKey = dateKey(new Date(2026, 10, 25));
    const draftKey = dateKey(new Date(2026, 10, 26));
    const current = {
      [requestedKey]: {
        night: { status: "requested" as const },
        day: { status: "draft" as const },
      },
      [draftKey]: { day: { status: "draft" as const } },
    };
    const next = approveRequest(current);

    expect(next[requestedKey]).toEqual({
      night: { status: "approved" },
      day: { status: "draft" },
    });
    expect(next[draftKey]).toEqual({ day: { status: "draft" } });
    expect(current[requestedKey].night?.status).toBe("requested");
  });
});
