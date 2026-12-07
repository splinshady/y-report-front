import { describe, expect, it } from "vitest";
import { acceptShiftReportNumber } from "./field-errors";

describe("accept shift report number", () => {
  it("оставляет число, дробь, минус и запятую как точку", () => {
    expect(acceptShiftReportNumber("")).toBe("");
    expect(acceptShiftReportNumber("-1.5")).toBe("-1.5");
    expect(acceptShiftReportNumber("1,5")).toBe("1.5");
    expect(acceptShiftReportNumber("-")).toBe("-");
    expect(acceptShiftReportNumber("10.")).toBe("10.");
  });

  it("отклоняет текст", () => {
    expect(acceptShiftReportNumber("нет")).toBeNull();
    expect(acceptShiftReportNumber("1e2")).toBeNull();
    expect(acceptShiftReportNumber("1.2.3")).toBeNull();
  });
});
