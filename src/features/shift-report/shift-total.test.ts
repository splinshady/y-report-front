import { describe, expect, it } from "vitest";
import { shiftReportCashEnd, shiftReportTotal } from "./shift-total";

const empty = { cashless: "", cash: "", discount: "", tip: "" };

describe("shift report total", () => {
  it("считает б/н + нал + скидка + чай", () => {
    expect(shiftReportTotal({ cashless: "10", cash: "2.5", discount: "1", tip: "0.5" })).toBe(14);
    expect(shiftReportTotal({ ...empty, cashless: "0.1", cash: "0.2" })).toBe(0.3);
  });

  it("пустое и незаконченное слагаемое считает нулём", () => {
    expect(shiftReportTotal(empty)).toBe(0);
    expect(shiftReportTotal({ ...empty, cashless: "-", cash: ".", discount: "4" })).toBe(4);
  });
});

describe("cash end", () => {
  it("считает нал начало + нал − мойка", () => {
    expect(shiftReportCashEnd({ cashStart: "100", cash: "20", wash: "5" })).toBe(115);
    expect(shiftReportCashEnd({ cashStart: "10", cash: "0.2", wash: "0.1" })).toBe(10.1);
    expect(shiftReportCashEnd({ cashStart: "", cash: "", wash: "" })).toBe(0);
    expect(shiftReportCashEnd({ cashStart: "4", cash: "-", wash: "." })).toBe(4);
  });
});
