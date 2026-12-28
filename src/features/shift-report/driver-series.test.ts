import { describe, expect, it } from "vitest";
import { type ShiftReport } from "./api";
import { chartPeriodStart, driverSeries, shiftMileage } from "./driver-series";

function report(
  partial: Pick<ShiftReport, "id" | "date" | "shift" | "shiftTotal" | "driver"> &
    Partial<Pick<ShiftReport, "mileageStart" | "mileageEnd">>,
): ShiftReport {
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
    ...partial,
  };
}

const today = new Date(2026, 10, 25);

describe("chart period", () => {
  it("считает неделю с понедельника, месяц и год до сегодня", () => {
    expect(chartPeriodStart(today, "week")).toBe("2026-11-23");
    expect(chartPeriodStart(today, "month")).toBe("2026-11-01");
    expect(chartPeriodStart(today, "year")).toBe("2026-01-01");
    expect(chartPeriodStart(today, "all")).toBeNull();
    expect(chartPeriodStart(new Date(2026, 10, 29), "week")).toBe("2026-11-23");
  });
});

describe("driver series", () => {
  const reports = [
    report({
      id: "anna-day",
      date: "2026-11-21",
      shift: "day",
      shiftTotal: 10,
      mileageStart: 100,
      mileageEnd: 160,
      driver: { name: "Анна", image: null },
    }),
    report({
      id: "anna-night",
      date: "2026-11-21",
      shift: "night",
      shiftTotal: 5,
      mileageStart: 40,
      mileageEnd: 10,
      driver: { name: "Анна", image: null },
    }),
    report({
      id: "boris",
      date: "2026-11-20",
      shift: "night",
      shiftTotal: 8,
      mileageStart: 0,
      mileageEnd: 30,
      driver: { name: "Борис", image: null },
    }),
    report({
      id: "old",
      date: "2025-12-31",
      shift: "day",
      shiftTotal: 99,
      mileageEnd: 1000,
      driver: { name: "Анна", image: null },
    }),
    report({
      id: "broken",
      date: "не дата",
      shift: "day",
      shiftTotal: 1,
      driver: { name: "Анна", image: null },
    }),
  ];

  it("пробег смены не уходит ниже нуля", () => {
    expect(shiftMileage({ mileageStart: 40, mileageEnd: 10 })).toBe(0);
    expect(shiftMileage({ mileageStart: 100, mileageEnd: 160 })).toBe(60);
  });

  it("складывает день и ночь водителя и пропускает дни без смены", () => {
    const earnings = driverSeries(reports, today, "all", "earnings");
    const anna = earnings.find((series) => series.driver === "Анна");
    const boris = earnings.find((series) => series.driver === "Борис");

    expect(earnings.map((series) => series.driver)).toEqual(["Анна", "Борис"]);
    expect(anna?.points.map((point) => [point.dateKey, point.value])).toEqual([
      ["2025-12-31", 99],
      ["2026-11-21", 15],
    ]);
    expect(boris?.points.map((point) => point.dateKey)).toEqual(["2026-11-20"]);
    expect(anna?.points.some((point) => point.dateKey === "2026-11-20")).toBe(false);
  });

  it("пробег за день не вычитает сломанный одометр", () => {
    const mileage = driverSeries(reports, today, "all", "mileage");
    const anna = mileage.find((series) => series.driver === "Анна");

    expect(anna?.points.find((point) => point.dateKey === "2026-11-21")?.value).toBe(60);
  });

  it("неделя, месяц и год отсекают более ранние смены", () => {
    expect(driverSeries(reports, today, "week", "earnings").flatMap((series) => series.points)).toEqual([]);
    expect(driverSeries(reports, today, "month", "earnings").flatMap((series) => series.points).map((point) => point.dateKey)).toEqual([
      "2026-11-21",
      "2026-11-20",
    ]);
    expect(
      driverSeries(reports, today, "year", "earnings").some((series) =>
        series.points.some((point) => point.dateKey === "2025-12-31"),
      ),
    ).toBe(false);
  });
});
