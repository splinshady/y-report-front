import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { ShiftReportRequestError, type ShiftReport, type ShiftReportApi, type ShiftReportInput } from "./api";
import { type ShiftReportFieldErrors, type ShiftReportFormError } from "./field-errors";
import { shiftReportMessages } from "./messages";
import { ShiftReportPage } from "./shift-report-page";

const today = new Date(2026, 10, 25);
const carId = "car-1";
const plate = "А777АА77";

const fieldLabels = {
  mileageStart: shiftReportMessages.mileageStart,
  mileageEnd: shiftReportMessages.mileageEnd,
  cashless: shiftReportMessages.cashless,
  cash: shiftReportMessages.cash,
  discount: shiftReportMessages.discount,
  tip: shiftReportMessages.tip,
  wash: shiftReportMessages.wash,
  lineTime: shiftReportMessages.lineTime,
  cashStart: shiftReportMessages.cashStart,
  cashEnd: shiftReportMessages.cashEnd,
  fuel: shiftReportMessages.fuel,
  cashTips: shiftReportMessages.cashTips,
  shiftTotal: shiftReportMessages.shiftTotal,
} as const;

type FieldKey = keyof typeof fieldLabels;

const carsApi: Pick<CarsApi, "list"> = {
  list: async () => [{ id: carId, plate, hasPhoto: false }],
};

function zeroValues(): Record<FieldKey, string> {
  return {
    mileageStart: "0",
    mileageEnd: "0",
    cashless: "0",
    cash: "0",
    discount: "0",
    tip: "0",
    wash: "0",
    lineTime: "0",
    cashStart: "0",
    cashEnd: "0",
    fuel: "0",
    cashTips: "0",
    shiftTotal: "0",
  };
}

function previousReport(partial: Pick<ShiftReport, "date" | "shift"> & Partial<ShiftReport>): ShiftReport {
  return {
    id: "report-prev",
    carId,
    mileageStart: 1,
    mileageEnd: 120.5,
    cashless: 0,
    cash: 0,
    discount: 0,
    tip: 0,
    wash: 0,
    lineTime: 0,
    cashStart: 3,
    cashEnd: 40,
    fuel: 0,
    cashTips: null,
    shiftTotal: 0,
    canEdit: true,
    canEditCashTips: true,
    driver: { name: "Анна", image: null },
    ...partial,
  };
}

function createMemoryApi(options?: {
  failure?: { fields?: ShiftReportFieldErrors; form?: Exclude<ShiftReportFormError, "save"> | null };
  reports?: ShiftReport[];
}) {
  const calls = { create: 0 };
  let lastInput: ShiftReportInput | null = null;
  let stored: ShiftReport | null = null;
  const initialReports = options?.reports ?? [];

  const api: ShiftReportApi = {
    async list() {
      const saved = stored ? [stored] : [];
      return [...initialReports.filter((report) => report.id !== stored?.id), ...saved];
    },
    async readById(reportId) {
      return stored?.id === reportId ? stored : null;
    },
    async read(requestCarId, date, shift) {
      if (!stored || stored.carId !== requestCarId || stored.date !== date || stored.shift !== shift) {
        return null;
      }
      return stored;
    },
    async create(input) {
      calls.create += 1;
      lastInput = input;
      if (options?.failure) {
        throw new ShiftReportRequestError(options.failure.fields ?? {}, options.failure.form ?? null);
      }
      stored = {
        id: "report-1",
        carId: input.carId,
        date: input.date,
        shift: input.shift,
        mileageStart: input.mileageStart,
        mileageEnd: input.mileageEnd,
        cashless: input.cashless,
        cash: input.cash,
        discount: input.discount,
        tip: input.tip,
        wash: input.wash,
        lineTime: input.lineTime,
        cashStart: input.cashStart,
        cashEnd: input.cashEnd,
        fuel: input.fuel,
        cashTips: input.cashTips,
        shiftTotal: input.shiftTotal,
        canEdit: true,
        canEditCashTips: true,
        driver: { name: "Анна", image: null },
      };
      return stored;
    },
    async update() {
      throw new Error("unused");
    },
    async remove() {
      throw new Error("unused");
    },
    async readPhoto() {
      return new Blob([Uint8Array.from([1, 2, 3])], { type: "image/png" });
    },
  };

  return {
    api,
    calls,
    lastInput: () => lastInput,
  };
}

function renderPage(api: ShiftReportApi, onCreated?: (reportId: string) => void) {
  const rootRoute = createRootRoute();
  const createRoutePage = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportCreate,
    component: () => (
      <ShiftReportPage carId={carId} today={today} api={api} carsApi={carsApi} onCreated={onCreated} />
    ),
  });
  const listRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.carReports,
    component: () => <p>{shiftReportMessages.titleForCar(plate)}</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([createRoutePage, listRoute]),
    history: createMemoryHistory({
      initialEntries: [paths.shiftReportCreate.replace("$carId", carId)],
    }),
  });

  return { router, ...render(<RouterProvider router={router} />) };
}

function fileInputs() {
  return [...document.querySelectorAll('input[type="file"]')] as HTMLInputElement[];
}

function chooseFile(input: HTMLInputElement, name: string) {
  const file = new File(["img"], name, { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
}

function chooseFiles(count: number) {
  for (let index = 0; index < count; index += 1) {
    const input = fileInputs()[0];
    if (!input) {
      break;
    }
    chooseFile(input, `photo-${index}.png`);
  }
}

function numberField(name: string) {
  return screen.getByRole("textbox", { name });
}

function fillNumbers(values: Partial<Record<FieldKey, string>>) {
  for (const key of Object.keys(values) as FieldKey[]) {
    const value = values[key];
    if (value == null || key === "shiftTotal") {
      continue;
    }
    fireEvent.change(numberField(fieldLabels[key]), { target: { value } });
  }
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("shift report page", () => {
  it("показывает дату, смену и номер машины", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);

    expect(await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) })).toBeTruthy();
    expect(screen.getByRole("link", { name: shiftReportMessages.back }).getAttribute("href")).toBe(
      paths.carReports.replace("$carId", carId),
    );
    expect(screen.getByRole("heading", { name: shiftReportMessages.onLine })).toBeTruthy();
    expect(screen.getByRole("heading", { name: shiftReportMessages.yandex })).toBeTruthy();
    expect(screen.getByRole("heading", { name: shiftReportMessages.cashSection })).toBeTruthy();
    expect(screen.getByRole("button", { name: shiftReportMessages.addPhoto })).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.dateLabel(today))).toBeTruthy();
    expect(screen.getByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` })).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.day)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.night)).toBeTruthy();
    expect(screen.getByRole("button", { name: shiftReportMessages.create }).className).toContain("min-h-touch");
    expect(fileInputs()).toHaveLength(1);
    expect(document.querySelectorAll('[data-slot="attachment"]')).toHaveLength(0);
    const mileageStart = numberField(shiftReportMessages.mileageStart);
    expect(mileageStart.className).toContain("min-h-touch");
    expect(mileageStart.getAttribute("type")).toBe("text");
    expect(mileageStart.getAttribute("inputmode")).toBe("decimal");
    expect(numberField(shiftReportMessages.shiftTotal).hasAttribute("readonly")).toBe(false);
    expect(screen.getByText(shiftReportMessages.cashTipsNote)).toBeTruthy();
    expect(numberField(shiftReportMessages.mileageStart).parentElement?.querySelector("[data-field-error]")?.className).toContain(
      "min-h-5",
    );
    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    expect(dateInput.type).toBe("date");
    expect(dateInput.className).toContain("max-w-full");
    expect(dateInput.className).toContain("min-w-0");
    expect(dateInput.className).toContain("w-full");
    expect(dateInput.parentElement?.className).toContain("max-w-full");
    expect(dateInput.parentElement?.className).toContain("min-w-0");
    expect(screen.getByText(shiftReportMessages.dateLabel(today))).toBeTruthy();
  });

  it("пустое поле не создаёт отчёт", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers({ ...zeroValues(), mileageStart: "" });
    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    const mileageStart = numberField(shiftReportMessages.mileageStart);
    expect(memory.calls.create).toBe(0);
    expect(mileageStart.getAttribute("aria-invalid")).toBe("true");
    expect(mileageStart.className).toContain("border-destructive");
    expect(screen.getByText(shiftReportMessages.fieldError.required)).toBeTruthy();

    fireEvent.change(mileageStart, { target: { value: "0" } });
    expect(mileageStart.getAttribute("aria-invalid")).toBe("false");
    expect(mileageStart.className).not.toContain("border-destructive");
  });

  it("создаёт отчёт без фото", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.photos).toEqual([]);
    expect(fileInputs()[0]?.getAttribute("aria-invalid")).not.toBe("true");
    expect(fileInputs()[0]?.className).not.toContain("border-destructive");
    expect(screen.queryByText(shiftReportMessages.photoMissing)).toBeNull();
    expect(screen.getByRole("button", { name: shiftReportMessages.addPhoto })).toBeTruthy();
  });

  it("не-изображение не создаёт отчёт", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    const input = fileInputs()[0];
    const file = new File(["note"], "note.txt", { type: "text/plain" });
    fireEvent.change(input as HTMLInputElement, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));

    expect(memory.calls.create).toBe(0);
    expect(screen.getByText(shiftReportMessages.fieldError.image)).toBeTruthy();
    expect(fileInputs()[0]?.getAttribute("aria-invalid")).toBe("true");
  });

  it("текст в числовое поле не попадает", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    const cash = numberField(shiftReportMessages.cash);
    fireEvent.change(cash, { target: { value: "нет" } });
    expect((cash as HTMLInputElement).value).not.toMatch(/нет/);

    fireEvent.change(cash, { target: { value: "20.5" } });
    expect((cash as HTMLInputElement).value).toBe("20.5");
  });

  it("принимает сотые с точкой и запятой и не берёт третий знак", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    const cash = numberField(shiftReportMessages.cash) as HTMLInputElement;
    fireEvent.change(cash, { target: { value: "23.45" } });
    expect(cash.value).toBe("23.45");

    fireEvent.change(cash, { target: { value: "23,45" } });
    expect(cash.value).toBe("23.45");

    fireEvent.change(cash, { target: { value: "23.456" } });
    expect(cash.value).toBe("23.45");

    fireEvent.change(cash, { target: { value: "23,456" } });
    expect(cash.value).toBe("23.45");

    fireEvent.change(cash, { target: { value: "0" } });
    expect(cash.value).toBe("0");
    fireEvent.change(cash, { target: { value: "23" } });
    expect(cash.value).toBe("23");

    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.cash).toBe(23);
  });

  it("создаёт отчёт с сотыми", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers({ ...zeroValues(), cashless: "23.45" });
    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.cashless).toBe(23.45);
    expect(memory.lastInput()?.shiftTotal).toBe(23.45);
  });

  it("при фокусе очищает предзаполненное число и оставляет уже введённое", async () => {
    const memory = createMemoryApi({
      reports: [previousReport({ date: "2026-11-24", shift: "night", mileageEnd: 120.5, cashEnd: 40 })],
    });
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });
    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("120.5");
    });

    const wash = numberField(shiftReportMessages.wash) as HTMLInputElement;
    const mileageStart = numberField(shiftReportMessages.mileageStart) as HTMLInputElement;
    const cashStart = numberField(shiftReportMessages.cashStart) as HTMLInputElement;
    const cashEnd = numberField(shiftReportMessages.cashEnd) as HTMLInputElement;
    const shiftTotal = numberField(shiftReportMessages.shiftTotal) as HTMLInputElement;
    const cashTips = numberField(shiftReportMessages.cashTips) as HTMLInputElement;
    const date = document.querySelector('input[type="date"]') as HTMLInputElement;

    expect(wash.value).toBe("0");
    expect(cashStart.value).toBe("40");
    expect(cashEnd.value).toBe("40");
    expect(shiftTotal.value).toBe("0");
    expect(cashTips.value).toBe("");

    fireEvent.focus(wash);
    expect(wash.value).toBe("");
    fireEvent.blur(wash);
    fireEvent.focus(wash);
    expect(wash.value).toBe("");

    fireEvent.focus(mileageStart);
    expect(mileageStart.value).toBe("");
    fireEvent.focus(cashStart);
    expect(cashStart.value).toBe("");
    fireEvent.focus(cashEnd);
    expect(cashEnd.value).toBe("");
    fireEvent.focus(shiftTotal);
    expect(shiftTotal.value).toBe("");
    fireEvent.focus(cashTips);
    expect(cashTips.value).toBe("");

    fireEvent.focus(date);
    expect(date.value).toBe("2026-11-25");

    fireEvent.change(wash, { target: { value: "23.45" } });
    fireEvent.blur(wash);
    fireEvent.focus(wash);
    expect(wash.value).toBe("23.45");

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.reset }));
    await waitFor(() => {
      expect((numberField(shiftReportMessages.wash) as HTMLInputElement).value).toBe("0");
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("120.5");
    });
    fireEvent.focus(numberField(shiftReportMessages.wash));
    expect((numberField(shiftReportMessages.wash) as HTMLInputElement).value).toBe("");
    fireEvent.focus(numberField(shiftReportMessages.mileageStart));
    expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("");
  });

  it("пустое обязательное поле после очистки не создаёт отчёт", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fireEvent.focus(numberField(shiftReportMessages.mileageStart));
    expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("");
    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    expect(memory.calls.create).toBe(0);
    expect(numberField(shiftReportMessages.mileageStart).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(shiftReportMessages.fieldError.required)).toBeTruthy();
  });

  it("ошибка поля с сервера подсвечивает это поле", async () => {
    const memory = createMemoryApi({ failure: { fields: { cash: "number" } } });
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    const cashField = numberField(shiftReportMessages.cash);
    fireEvent.focus(cashField);
    fireEvent.change(cashField, { target: { value: "0" } });
    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));

    const cash = await screen.findByRole("textbox", { name: shiftReportMessages.cash });
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(cash.getAttribute("aria-invalid")).toBe("true");
    expect(cash.className).toContain("border-destructive");
    expect(screen.getByText(shiftReportMessages.fieldError.number)).toBeTruthy();
  });

  it("ноль и четыре фото сохраняют введённый итог и не показывают отчёт", async () => {
    const memory = createMemoryApi();
    await memory.api.create({
      carId,
      date: "2026-11-25",
      shift: "day",
      mileageStart: 9,
      mileageEnd: 9,
      cashless: 9,
      cash: 9,
      discount: 9,
      tip: 9,
      wash: 9,
      lineTime: 9,
      cashStart: 9,
      cashEnd: 9,
      fuel: 9,
      cashTips: 9,
      shiftTotal: 9,
      photos: [
        { contentType: "image/png", data: "aa" },
        { contentType: "image/png", data: "bb" },
        { contentType: "image/png", data: "cc" },
        { contentType: "image/png", data: "dd" },
      ],
    });
    memory.calls.create = 0;
    const opened: string[] = [];
    renderPage(memory.api, (reportId) => {
      opened.push(reportId);
    });
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });
    expect(document.querySelector("dl")).toBeNull();

    fillNumbers({
      ...zeroValues(),
      mileageEnd: "-1.5",
      cashless: "3",
      cash: "2",
      discount: "1",
      tip: "1",
    });
    expect((numberField(shiftReportMessages.shiftTotal) as HTMLInputElement).value).toBe("7");
    fireEvent.change(numberField(shiftReportMessages.cashTips), { target: { value: "" } });
    chooseFiles(4);
    fireEvent.click(screen.getByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` }));
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));

    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
      expect(opened).toEqual(["report-1"]);
    });
    expect(memory.lastInput()?.shift).toBe("night");
    expect(memory.lastInput()?.shiftTotal).toBe(7);
    expect(memory.lastInput()?.cashTips).toBeNull();
    expect(memory.lastInput()?.mileageStart).toBe(9);
    expect(memory.lastInput()?.mileageEnd).toBe(-1.5);
    expect(memory.lastInput()?.photos).toHaveLength(4);
    expect(document.querySelector("dl")).toBeNull();
  });

  it("будущий день уходит на сервер, ошибка смены показывается на форме", async () => {
    const memory = createMemoryApi({ failure: { form: "shift" } });
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    chooseFiles(4);
    const date = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(date, { target: { value: "2026-11-26" } });
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.date).toBe("2026-11-26");
    expect(screen.queryByText(shiftReportMessages.fieldError.date)).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(shiftReportMessages.formError.shift);
    expect(date.className).toContain("border-destructive");
  });

  it("предзаполняет пробег и нал из конца предыдущего отчёта", async () => {
    const memory = createMemoryApi({
      reports: [
        previousReport({ id: "older", date: "2026-11-23", shift: "night", mileageEnd: 10, cashEnd: 4 }),
        previousReport({ date: "2026-11-24", shift: "night", mileageEnd: 120.5, cashEnd: 40 }),
        previousReport({ id: "later", date: "2026-11-26", shift: "day", mileageEnd: 500, cashEnd: 90 }),
        previousReport({ id: "same-day-night", date: "2026-11-25", shift: "night", mileageEnd: 200, cashEnd: 70 }),
      ],
    });
    renderPage(memory.api);

    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("120.5");
      expect((numberField(shiftReportMessages.cashStart) as HTMLInputElement).value).toBe("40");
      expect((numberField(shiftReportMessages.cashEnd) as HTMLInputElement).value).toBe("40");
    });

    fireEvent.change(numberField(shiftReportMessages.mileageStart), { target: { value: "5" } });
    const date = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(date, { target: { value: "2026-11-20" } });

    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("5");
      expect((numberField(shiftReportMessages.cashStart) as HTMLInputElement).value).toBe("0");
    });
  });

  it("сброс стирает введённое и снова предзаполняет пробег и нал", async () => {
    const memory = createMemoryApi({
      reports: [previousReport({ date: "2026-11-24", shift: "night", mileageEnd: 120.5, cashEnd: 40 })],
    });
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });
    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("120.5");
    });

    const date = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.click(screen.getByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` }));
    fireEvent.change(numberField(shiftReportMessages.mileageStart), { target: { value: "8" } });
    fireEvent.change(numberField(shiftReportMessages.cashEnd), { target: { value: "7" } });
    fireEvent.change(numberField(shiftReportMessages.wash), { target: { value: "15" } });
    fireEvent.change(numberField(shiftReportMessages.cashTips), { target: { value: "50" } });
    fireEvent.change(numberField(shiftReportMessages.shiftTotal), { target: { value: "20" } });
    chooseFiles(2);

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.reset }));

    expect(date.value).toBe("2026-11-25");
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("120.5");
    expect((numberField(shiftReportMessages.cashStart) as HTMLInputElement).value).toBe("40");
    expect((numberField(shiftReportMessages.cashEnd) as HTMLInputElement).value).toBe("40");
    expect((numberField(shiftReportMessages.wash) as HTMLInputElement).value).toBe("0");
    expect((numberField(shiftReportMessages.fuel) as HTMLInputElement).value).toBe("0");
    expect((numberField(shiftReportMessages.cashTips) as HTMLInputElement).value).toBe("");
    expect((numberField(shiftReportMessages.shiftTotal) as HTMLInputElement).value).toBe("0");
    expect(document.querySelectorAll('[data-slot="attachment"]')).toHaveLength(0);
  });

  it("для ночной смены берёт дневной отчёт того же дня", async () => {
    const memory = createMemoryApi({
      reports: [previousReport({ date: "2026-11-25", shift: "day", mileageEnd: 80, cashEnd: 15 })],
    });
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fireEvent.click(screen.getByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` }));

    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("80");
      expect((numberField(shiftReportMessages.cashStart) as HTMLInputElement).value).toBe("15");
    });
  });

  it("мойка и поля без предзаполнения начинаются с нуля, пустая АЗС сохраняется как ноль", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    for (const label of [
      shiftReportMessages.mileageEnd,
      shiftReportMessages.cashless,
      shiftReportMessages.cash,
      shiftReportMessages.discount,
      shiftReportMessages.tip,
      shiftReportMessages.wash,
      shiftReportMessages.lineTime,
      shiftReportMessages.fuel,
      shiftReportMessages.mileageStart,
      shiftReportMessages.cashStart,
    ]) {
      expect((numberField(label) as HTMLInputElement).value).toBe("0");
    }
    expect((numberField(shiftReportMessages.cashTips) as HTMLInputElement).value).toBe("");

    fireEvent.change(numberField(shiftReportMessages.fuel), { target: { value: "" } });
    chooseFiles(4);
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));

    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.fuel).toBe(0);
    expect(memory.lastInput()?.wash).toBe(0);
    expect(memory.lastInput()?.cashTips).toBeNull();
    expect(numberField(shiftReportMessages.fuel).getAttribute("aria-invalid")).not.toBe("true");
  });

  it("итог за смену складывает б/н, нал, скидку и чай", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    expect((numberField(shiftReportMessages.shiftTotal) as HTMLInputElement).value).toBe("0");
    fillNumbers({ cashless: "10", cash: "2.5", discount: "1", tip: "0.5", wash: "100" });
    expect((numberField(shiftReportMessages.shiftTotal) as HTMLInputElement).value).toBe("14");
    expect((numberField(shiftReportMessages.cashEnd) as HTMLInputElement).value).toBe("-97.5");
  });

  it("нал конец считает начало, нал яндекса и мойку и сбрасывает ручное значение", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers({ cashStart: "100", cash: "20", wash: "5" });
    const cashEnd = numberField(shiftReportMessages.cashEnd) as HTMLInputElement;
    expect(cashEnd.value).toBe("115");

    fireEvent.change(cashEnd, { target: { value: "50" } });
    fillNumbers({ mileageEnd: "9" });
    expect(cashEnd.value).toBe("50");

    fillNumbers({ wash: "15" });
    expect(cashEnd.value).toBe("105");
  });

  it("ручной итог сбрасывается в блоке Яндекс, а прокрутка не меняет число", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers({ cashless: "10", cash: "2" });
    const total = numberField(shiftReportMessages.shiftTotal) as HTMLInputElement;
    fireEvent.change(total, { target: { value: "20" } });
    fillNumbers({ wash: "100" });
    expect(total.value).toBe("20");

    fillNumbers({ cash: "5" });
    expect(total.value).toBe("15");
    fireEvent.change(total, { target: { value: "20" } });

    total.focus();
    const focusedWheel = new WheelEvent("wheel", { deltaY: 120, cancelable: true, bubbles: true });
    total.dispatchEvent(focusedWheel);
    expect(focusedWheel.defaultPrevented).toBe(true);
    expect(total.value).toBe("20");

    total.blur();
    const idleWheel = new WheelEvent("wheel", { deltaY: 120, cancelable: true, bubbles: true });
    total.dispatchEvent(idleWheel);
    expect(idleWheel.defaultPrevented).toBe(false);
  });

  it("добавляет до десяти маленьких фото", async () => {
    const memory = createMemoryApi();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    fillNumbers(zeroValues());
    chooseFiles(4);
    expect(screen.getByRole("button", { name: shiftReportMessages.addPhoto }).className).toContain("size-20");
    chooseFiles(6);

    const images = document.querySelectorAll("img");
    expect(images).toHaveLength(10);
    expect(images[0]?.parentElement?.className).toContain("size-20");
    expect(screen.queryByRole("button", { name: shiftReportMessages.addPhoto })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await waitFor(() => {
      expect(memory.calls.create).toBe(1);
    });
    expect(memory.lastInput()?.photos).toHaveLength(10);
  });

  it("возвращает заполненные поля и фото после закрытия формы", async () => {
    const memory = createMemoryApi({
      reports: [previousReport({ date: "2026-11-24", shift: "night", mileageEnd: 120.5, cashEnd: 40 })],
    });
    const view = renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });
    fillNumbers({ mileageStart: "5", cash: "15" });
    chooseFile(fileInputs()[0] as HTMLInputElement, "осмотр.png");
    await waitFor(() => {
      expect(localStorage.getItem(`y-report.shift-report-draft.${carId}`)).toContain("осмотр.png");
    });

    view.unmount();
    renderPage(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.createForCar(plate) });

    expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("5");
    expect((numberField(shiftReportMessages.cash) as HTMLInputElement).value).toBe("15");
    expect(screen.getByRole("img", { name: "осмотр.png" })).toBeTruthy();
    await waitFor(() => {
      expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("5");
    });
  });
});
