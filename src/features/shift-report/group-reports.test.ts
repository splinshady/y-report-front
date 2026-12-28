import { describe, expect, it } from "vitest";
import { type ShiftReport } from "./api";
import { dayTotal, groupReportsByDate } from "./group-reports";

function report(partial: Pick<ShiftReport, "id" | "date" | "shift"> & Partial<Pick<ShiftReport, "shiftTotal">>): ShiftReport {
  return {
    carId: "car-1",
    mileageStart: 0,
    mileageEnd: 0,
    cashless: 0,
    cash: 0,
    discount: 0,
    tip: 0,
    wash: 0,
    lineTime: 0,
    cashStart: 0,
    cashEnd: 0,
    fuel: 0,
    cashTips: null,
    shiftTotal: 0,
    canEdit: true,
    canEditCashTips: true,
    driver: { name: "Анна", image: null },
    ...partial,
  };
}

describe("groupReportsByDate", () => {
  it("собирает день и ночь одной даты в одну строку", () => {
    const groups = groupReportsByDate([
      report({ id: "night", date: "2026-11-21", shift: "night" }),
      report({ id: "day", date: "2026-11-21", shift: "day" }),
      report({ id: "other", date: "2026-11-20", shift: "day" }),
    ]);

    expect(groups.map((group) => group.dateKey)).toEqual(["2026-11-21", "2026-11-20"]);
    expect(groups[0]?.day?.id).toBe("day");
    expect(groups[0]?.night?.id).toBe("night");
    expect(groups[1]?.day?.id).toBe("other");
    expect(groups[1]?.night).toBeNull();
  });

  it("не создаёт строку без отчёта", () => {
    expect(groupReportsByDate([])).toEqual([]);
  });

  it("складывает итог дня из существующих смен", () => {
    const [both, onlyDay] = groupReportsByDate([
      report({ id: "night", date: "2026-11-21", shift: "night", shiftTotal: 8 }),
      report({ id: "day", date: "2026-11-21", shift: "day", shiftTotal: 11 }),
      report({ id: "other", date: "2026-11-20", shift: "day", shiftTotal: 5 }),
    ]);

    expect(dayTotal(both!)).toBe(19);
    expect(dayTotal(onlyDay!)).toBe(5);
  });
});
