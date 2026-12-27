import { afterEach, describe, expect, it } from "vitest";
import { clearShiftReportDraft, fileFromPhotoDraft, photoDraft, readShiftReportDraft, writeShiftReportDraft } from "./report-draft";

const numbers = {
  mileageStart: "10",
  mileageEnd: "",
  cashless: "",
  cash: "15",
  discount: "",
  tip: "",
  wash: "",
  lineTime: "",
  cashStart: "",
  cashEnd: "",
  fuel: "",
  cashTips: "",
};

afterEach(() => {
  localStorage.clear();
});

describe("shift report draft", () => {
  it("сохраняет поля и фото и стирает их по машине", async () => {
    const photo = await photoDraft(new File(["img"], "осмотр.png", { type: "image/png" }));
    writeShiftReportDraft("car-1", {
      date: "2026-11-25",
      shift: "night",
      numbers,
      shiftTotal: null,
      manualCashEnd: null,
      touchedStart: { mileageStart: true, cashStart: false },
      entered: {
        mileageStart: true,
        mileageEnd: false,
        cashless: false,
        cash: true,
        discount: false,
        tip: false,
        wash: false,
        lineTime: false,
        cashStart: false,
        cashEnd: false,
        fuel: false,
        cashTips: false,
        shiftTotal: false,
      },
      photos: [photo],
    });

    const stored = readShiftReportDraft("car-1");
    expect(stored?.date).toBe("2026-11-25");
    expect(stored?.shift).toBe("night");
    expect(stored?.numbers.cash).toBe("15");
    expect(stored?.touchedStart.mileageStart).toBe(true);
    expect(stored?.entered.cash).toBe(true);
    expect(stored?.entered.mileageEnd).toBe(false);
    expect(fileFromPhotoDraft(stored?.photos[0] ?? photo).name).toBe("осмотр.png");
    expect(readShiftReportDraft("car-2")).toBeNull();

    clearShiftReportDraft("car-1");
    expect(readShiftReportDraft("car-1")).toBeNull();
  });

  it("игнорирует повреждённую запись", () => {
    localStorage.setItem("y-report.shift-report-draft.car-1", "{");
    expect(readShiftReportDraft("car-1")).toBeNull();
  });
});
