import { describe, expect, it } from "vitest";
import { type ShiftReport } from "./api";
import { contributionWeeks, shiftHeat } from "./contribution-grid";

function report(partial: Pick<ShiftReport, "id" | "date" | "shift" | "shiftTotal">): ShiftReport {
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
    canEdit: true,
    canEditCashTips: true,
    driver: { name: "Анна", image: null },
    ...partial,
  };
}

describe("shift heat", () => {
  it("красит сумму дня и ночи по ступеням", () => {
    expect(shiftHeat(null)).toBe("empty");
    expect(shiftHeat(0)).toBe("pale");
    expect(shiftHeat(600)).toBe("pale");
    expect(shiftHeat(601)).toBe("soft");
    expect(shiftHeat(800)).toBe("soft");
    expect(shiftHeat(801)).toBe("mid");
    expect(shiftHeat(1000)).toBe("mid");
    expect(shiftHeat(1001)).toBe("vivid");
    expect(shiftHeat(1200)).toBe("vivid");
    expect(shiftHeat(1399)).toBe("vivid");
    expect(shiftHeat(1400)).toBe("gold");
    expect(shiftHeat(2000)).toBe("gold");
  });
});

describe("contribution weeks", () => {
  const today = new Date(2026, 10, 25);

  it("складывает день и ночь в клетку понедельника", () => {
    const weeks = contributionWeeks(
      [
        report({ id: "day", date: "2026-11-21", shift: "day", shiftTotal: 700 }),
        report({ id: "night", date: "2026-11-21", shift: "night", shiftTotal: 200 }),
      ],
      today,
    );

    expect(weeks).toHaveLength(53);
    expect(weeks[0]).toHaveLength(7);
    expect(weeks[0]?.[0]?.date.getDay()).toBe(1);
    expect(weeks.at(-1)?.at(-1)?.date.getDay()).toBe(0);
    const cell = weeks.flat().find((item) => item.dateKey === "2026-11-21");
    expect(cell?.total).toBe(900);
    expect(cell?.heat).toBe("mid");
    expect(weeks.flat().find((item) => item.dateKey === "2026-11-19")?.heat).toBe("empty");
  });
});
