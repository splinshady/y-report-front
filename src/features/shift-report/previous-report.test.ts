import { describe, expect, it } from "vitest";
import { previousShiftReport } from "./previous-report";

const reports = [
  { id: "24-day", date: "2026-11-24", shift: "day" as const },
  { id: "24-night", date: "2026-11-24", shift: "night" as const },
  { id: "25-day", date: "2026-11-25", shift: "day" as const },
  { id: "26-night", date: "2026-11-26", shift: "night" as const },
];

describe("previous shift report", () => {
  it("берёт самый поздний отчёт раньше выбранных даты и смены", () => {
    expect(previousShiftReport(reports, "2026-11-25", "day")?.id).toBe("24-night");
    expect(previousShiftReport(reports, "2026-11-25", "night")?.id).toBe("25-day");
    expect(previousShiftReport(reports, "2026-11-26", "day")?.id).toBe("25-day");
    expect(previousShiftReport(reports, "2026-11-27", "day")?.id).toBe("26-night");
  });

  it("не берёт отчёт той же смены и более поздний отчёт", () => {
    expect(previousShiftReport(reports, "2026-11-24", "day")).toBeNull();
    expect(previousShiftReport(reports, "2026-11-24", "night")?.id).toBe("24-day");
    expect(previousShiftReport(reports, "2026-11-26", "night")?.id).toBe("25-day");
  });

  it("для пустого списка и неверной даты возвращает пусто", () => {
    expect(previousShiftReport([], "2026-11-25", "day")).toBeNull();
    expect(previousShiftReport(reports, "2026-02-31", "day")).toBeNull();
  });
});
