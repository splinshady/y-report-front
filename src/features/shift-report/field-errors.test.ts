import { describe, expect, it } from "vitest";
import { acceptShiftReportNumber } from "./field-errors";

describe("accept shift report number", () => {
  it("оставляет число, дробь, минус и запятую как точку", () => {
    expect(acceptShiftReportNumber("")).toBe("");
    expect(acceptShiftReportNumber("0")).toBe("0");
    expect(acceptShiftReportNumber("23")).toBe("23");
    expect(acceptShiftReportNumber("23.45")).toBe("23.45");
    expect(acceptShiftReportNumber("23,45")).toBe("23.45");
    expect(acceptShiftReportNumber("-1.5")).toBe("-1.5");
    expect(acceptShiftReportNumber("1,5")).toBe("1.5");
    expect(acceptShiftReportNumber("-")).toBe("-");
    expect(acceptShiftReportNumber("10.")).toBe("10.");
    expect(acceptShiftReportNumber("23,")).toBe("23.");
  });

  it("отклоняет текст и третий знак после разделителя", () => {
    expect(acceptShiftReportNumber("нет")).toBeNull();
    expect(acceptShiftReportNumber("1e2")).toBeNull();
    expect(acceptShiftReportNumber("1.2.3")).toBeNull();
    expect(acceptShiftReportNumber("23.456")).toBeNull();
    expect(acceptShiftReportNumber("23,456")).toBeNull();
  });
});
