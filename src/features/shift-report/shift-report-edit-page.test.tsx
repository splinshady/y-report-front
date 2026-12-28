import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import {
  ShiftReportRequestError,
  type ShiftReport,
  type ShiftReportApi,
  type ShiftReportUpdateInput,
} from "./api";
import { shiftReportMessages } from "./messages";
import { ShiftReportEditPage } from "./shift-report-edit-page";
import { ShiftReportList } from "./shift-report-list";

const carId = "car-1";
const plate = "А777АА77";

const report: ShiftReport = {
  id: "report-1",
  carId,
  date: "2026-11-25",
  shift: "day",
  mileageStart: 10,
  mileageEnd: 20,
  cashless: 10,
  cash: 20,
  discount: 1,
  tip: 2,
  wash: 3,
  lineTime: 8.5,
  cashStart: 50,
  cashEnd: 67,
  fuel: 4,
  cashTips: 15,
  shiftTotal: 33,
  canEdit: true,
  canEditCashTips: true,
  driver: { name: "Анна", image: null },
};

const carsApi: Pick<CarsApi, "list" | "readPhoto"> = {
  list: async () => [{ id: carId, plate, hasPhoto: false }],
  readPhoto: async () => null,
};

function memoryApi(options?: { report?: ShiftReport; failure?: { fields: { cash?: "number" } } }) {
  let stored = options?.report ?? report;
  const calls = { update: 0 };
  let lastInput: ShiftReportUpdateInput | null = null;
  const api: ShiftReportApi = {
    async list() {
      return [stored];
    },
    async readById(reportId) {
      return stored.id === reportId ? stored : null;
    },
    async read() {
      return stored;
    },
    async create() {
      return stored;
    },
    async update(_reportId, input) {
      calls.update += 1;
      lastInput = input;
      if (options?.failure) {
        throw new ShiftReportRequestError(options.failure.fields, null);
      }
      stored = {
        ...stored,
        ...input,
        cashTips: stored.canEditCashTips ? input.cashTips : stored.cashTips,
      };
      return stored;
    },
    async remove() {
      return;
    },
    async readPhoto(_reportId, slot) {
      if (slot > 2) {
        return null;
      }
      return new Blob([Uint8Array.from([1, 2, 3])], { type: "image/png" });
    },
  };

  return {
    api,
    calls,
    lastInput: () => lastInput,
    stored: () => stored,
  };
}

function renderEdit(api: ShiftReportApi) {
  let openView: ((reportId: string) => void) | undefined;
  const rootRoute = createRootRoute();
  const editRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportEdit,
    component: () => (
      <ShiftReportEditPage
        carId={carId}
        reportId={report.id}
        api={api}
        carsApi={carsApi}
        onSaved={(reportId) => {
          openView?.(reportId);
        }}
      />
    ),
  });
  const viewRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportView,
    component: () => <p>{shiftReportMessages.shiftTotal}</p>,
  });
  const listRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.carReports,
    component: () => <ShiftReportList carId={carId} api={api} carsApi={carsApi} today={new Date(2026, 10, 25)} />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([editRoute, viewRoute, listRoute]),
    history: createMemoryHistory({
      initialEntries: [paths.shiftReportEdit.replace("$carId", carId).replace("$reportId", report.id)],
    }),
  });

  openView = (reportId) => {
    void router.navigate({ to: paths.shiftReportView, params: { carId, reportId } });
  };
  return { router, ...render(<RouterProvider router={router} />) };
}

function numberField(name: string) {
  return screen.getByRole("textbox", { name });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("shift report edit page", () => {
  it("показывает текущие значения, дату, смену и машину без правки этих полей", async () => {
    const memory = memoryApi();
    renderEdit(memory.api);

    expect(await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) })).toBeTruthy();
    expect(screen.getByText(plate)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.dateLabel(new Date(2026, 10, 25)))).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.day)).toBeTruthy();
    expect(document.querySelector('input[type="date"]')).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect((numberField(shiftReportMessages.mileageStart) as HTMLInputElement).value).toBe("10");
    expect((numberField(shiftReportMessages.cashTips) as HTMLInputElement).value).toBe("15");
    expect((numberField(shiftReportMessages.shiftTotal) as HTMLInputElement).value).toBe("33");
    expect(screen.getByRole("button", { name: shiftReportMessages.save })).toBeTruthy();
    expect(screen.getByRole("link", { name: shiftReportMessages.cancel })).toBeTruthy();
  });

  it("при фокусе очищает предзаполненное число и оставляет уже введённое", async () => {
    const memory = memoryApi();
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });

    const wash = numberField(shiftReportMessages.wash) as HTMLInputElement;
    expect(wash.value).toBe("3");
    fireEvent.focus(wash);
    expect(wash.value).toBe("");
    fireEvent.change(wash, { target: { value: "4.5" } });
    fireEvent.blur(wash);
    fireEvent.focus(wash);
    expect(wash.value).toBe("4.5");
  });

  it("пустое поле не сохраняет отчёт", async () => {
    const memory = memoryApi();
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });

    fireEvent.focus(numberField(shiftReportMessages.mileageStart));
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.save }));
    expect(memory.calls.update).toBe(0);
    expect(screen.getByText(shiftReportMessages.fieldError.required)).toBeTruthy();

    const wash = numberField(shiftReportMessages.wash) as HTMLInputElement;
    expect(wash.value).toBe("3");
    fireEvent.focus(wash);
    expect(wash.value).toBe("");
  });

  it("сохраняет правку, возвращает к отчёту и обновляет итог в списке", async () => {
    const memory = memoryApi();
    const view = renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });

    const cashless = numberField(shiftReportMessages.cashless);
    fireEvent.focus(cashless);
    fireEvent.change(cashless, { target: { value: "40" } });
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.save }));
    await waitFor(() => {
      expect(memory.calls.update).toBe(1);
    });
    expect(memory.lastInput()?.cashless).toBe(40);
    expect(memory.lastInput()?.photos).toEqual([{ slot: 1 }, { slot: 2 }]);
    await view.router.load();
    expect(view.router.state.location.pathname).toBe(
      paths.shiftReportView.replace("$carId", carId).replace("$reportId", report.id),
    );

    await view.router.navigate({ to: paths.carReports, params: { carId } });
    await view.router.load();
    expect((await screen.findAllByText(shiftReportMessages.moneyAmount(memory.stored().shiftTotal))).length).toBeGreaterThan(
      0,
    );
  });

  it("отмена возвращает к отчёту без сохранения", async () => {
    const memory = memoryApi();
    const view = renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });

    fireEvent.click(screen.getByRole("link", { name: shiftReportMessages.cancel }));
    await view.router.load();
    expect(memory.calls.update).toBe(0);
    expect(view.router.state.location.pathname).toBe(
      paths.shiftReportView.replace("$carId", carId).replace("$reportId", report.id),
    );
  });

  it("не пишет черновик создания", async () => {
    const memory = memoryApi();
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });
    fireEvent.change(numberField(shiftReportMessages.wash), { target: { value: "9" } });
    expect(localStorage.length).toBe(0);
  });

  it("автор видит пустые чаевые наличные и может их заполнить", async () => {
    const memory = memoryApi({ report: { ...report, cashTips: null, canEditCashTips: true } });
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });
    const cashTips = numberField(shiftReportMessages.cashTips) as HTMLInputElement;
    expect(cashTips.value).toBe("");
    fireEvent.change(cashTips, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.save }));
    await waitFor(() => {
      expect(memory.calls.update).toBe(1);
    });
    expect(memory.lastInput()?.cashTips).toBe(8);
  });

  it("владелец не видит чаевые наличные чужого отчёта", async () => {
    const memory = memoryApi({ report: { ...report, cashTips: null, canEditCashTips: false } });
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });
    expect(screen.queryByRole("textbox", { name: shiftReportMessages.cashTips })).toBeNull();
  });

  it("ошибка поля с сервера подсвечивает это поле", async () => {
    const memory = memoryApi({ failure: { fields: { cash: "number" } } });
    renderEdit(memory.api);
    await screen.findByRole("heading", { name: shiftReportMessages.editForCar(plate) });

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.save }));
    await waitFor(() => {
      expect(memory.calls.update).toBe(1);
    });
    await waitFor(() => {
      expect(numberField(shiftReportMessages.cash).getAttribute("aria-invalid")).toBe("true");
    });
    expect(screen.getByText(shiftReportMessages.fieldError.number)).toBeTruthy();
    expect((numberField(shiftReportMessages.cash) as HTMLInputElement).value).toBe("20");
  });
});
