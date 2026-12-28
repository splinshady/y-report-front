import { afterEach, describe, expect, it, vi } from "vitest";
import { apiPaths } from "../../lib/api-paths";
import { isShiftReportDateAllowed, shiftReportApi, shiftReportSchema, type ShiftReportInput } from "./api";

const savedReport = {
  id: "report-1",
  carId: "car-1",
  date: "2026-11-25",
  shift: "day" as const,
  mileageStart: 0,
  mileageEnd: -1.5,
  cashless: 10,
  cash: 20,
  discount: 1,
  tip: 2,
  wash: 3,
  lineTime: 8.5,
  cashStart: 50,
  cashEnd: 70,
  fuel: 4,
  cashTips: 15,
  shiftTotal: 7,
  canEdit: true,
  canEditCashTips: true,
  driver: { name: "Анна", image: null },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("shiftReportApi", () => {
  it("прошедший, сегодняшний и будущий день проходят", () => {
    expect(isShiftReportDateAllowed("2026-11-24")).toBe(true);
    expect(isShiftReportDateAllowed("2026-11-25")).toBe(true);
    expect(isShiftReportDateAllowed("2026-11-26")).toBe(true);
    expect(isShiftReportDateAllowed("2026-02-31")).toBe(false);
  });

  it("читает и пишет отчёт с сессионной cookie", async () => {
    const png = new Uint8Array([1, 2, 3]);
    const photos: ShiftReportInput["photos"] = [
      { contentType: "image/png", data: "aaaa" },
      { contentType: "image/png", data: "bbbb" },
      { contentType: "image/png", data: "cccc" },
      { contentType: "image/png", data: "dddd" },
    ];
    const input = {
      carId: "car-1",
      date: "2026-11-25",
      shift: "day" as const,
      mileageStart: savedReport.mileageStart,
      mileageEnd: savedReport.mileageEnd,
      cashless: savedReport.cashless,
      cash: savedReport.cash,
      discount: savedReport.discount,
      tip: savedReport.tip,
      wash: savedReport.wash,
      lineTime: savedReport.lineTime,
      cashStart: savedReport.cashStart,
      cashEnd: savedReport.cashEnd,
      fuel: savedReport.fuel,
      cashTips: savedReport.cashTips,
      shiftTotal: savedReport.shiftTotal,
      photos,
    };
    const fetchMock = vi.fn(async (request: RequestInfo | URL, init?: RequestInit) => {
      const url = String(request);
      if (init?.method === "POST" && url === apiPaths.shiftReports) {
        return new Response(JSON.stringify(savedReport), { status: 201 });
      }
      if (init?.method === "PUT" && url === apiPaths.shiftReportById("report-1")) {
        return new Response(JSON.stringify({ ...savedReport, shiftTotal: 21 }), { status: 200 });
      }
      if (init?.method === "DELETE" && url === apiPaths.shiftReportById("report-1")) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url === apiPaths.shiftReportPhoto("report-1", 1)) {
        return new Response(png, { status: 200, headers: { "content-type": "image/png" } });
      }
      if (url === apiPaths.shiftReport("car-1", "2026-11-26", "night")) {
        return new Response(JSON.stringify({ error: "missing" }), { status: 404 });
      }

      return new Response(JSON.stringify(savedReport), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(shiftReportSchema.parse(await shiftReportApi.read("car-1", "2026-11-25", "day"))).toEqual(savedReport);
    expect(await shiftReportApi.read("car-1", "2026-11-26", "night")).toBeNull();
    expect(await shiftReportApi.create(input)).toEqual(savedReport);
    const updateInput = {
      mileageStart: savedReport.mileageStart,
      mileageEnd: savedReport.mileageEnd,
      cashless: savedReport.cashless,
      cash: savedReport.cash,
      discount: savedReport.discount,
      tip: savedReport.tip,
      wash: savedReport.wash,
      lineTime: savedReport.lineTime,
      cashStart: savedReport.cashStart,
      cashEnd: savedReport.cashEnd,
      fuel: savedReport.fuel,
      cashTips: savedReport.cashTips,
      shiftTotal: 21,
      photos: [{ slot: 1 }, { contentType: "image/png", data: "eeee" }],
    };
    expect(await shiftReportApi.update("report-1", updateInput)).toEqual({ ...savedReport, shiftTotal: 21 });
    await shiftReportApi.remove("report-1");
    const photo = await shiftReportApi.readPhoto("report-1", 1);
    expect(photo).toBeInstanceOf(Blob);

    expect(fetchMock).toHaveBeenNthCalledWith(1, apiPaths.shiftReport("car-1", "2026-11-25", "day"), {
      credentials: "include",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, apiPaths.shiftReport("car-1", "2026-11-26", "night"), {
      credentials: "include",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(3, apiPaths.shiftReports, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    expect(fetchMock).toHaveBeenNthCalledWith(4, apiPaths.shiftReportById("report-1"), {
      method: "PUT",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(updateInput),
    });
    expect(fetchMock).toHaveBeenNthCalledWith(5, apiPaths.shiftReportById("report-1"), {
      method: "DELETE",
      credentials: "include",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(6, apiPaths.shiftReportPhoto("report-1", 1), {
      credentials: "include",
    });
  });

  it("ошибка сохранения приходит полями", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "invalid", fields: { mileageEnd: "required" }, form: "shift" }), {
            status: 400,
          }),
      ),
    );

    await expect(
      shiftReportApi.create({
        carId: "car-1",
        date: "2026-11-25",
        shift: "day",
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
        cashTips: 0,
        shiftTotal: 0,
        photos: [
          { contentType: "image/png", data: "aa" },
          { contentType: "image/png", data: "bb" },
          { contentType: "image/png", data: "cc" },
          { contentType: "image/png", data: "dd" },
        ],
      }),
    ).rejects.toMatchObject({
      name: "ShiftReportRequestError",
      fields: { mileageEnd: "required" },
      form: "shift",
    });
  });
});
