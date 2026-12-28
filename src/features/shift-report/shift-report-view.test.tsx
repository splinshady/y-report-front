import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { paths } from "../../routes/paths";
import { type CarsApi } from "../cars/api";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { shiftReportMessages } from "./messages";
import { ShiftReportView } from "./shift-report-view";

const carId = "car-1";
const plate = "А777АА77";

const report: ShiftReport = {
  id: "report-1",
  carId,
  date: "2026-11-25",
  shift: "day",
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

const carsApi: Pick<CarsApi, "list"> = {
  list: async () => [{ id: carId, plate, hasPhoto: false }],
};

function memoryApi(current: ShiftReport, reports: ShiftReport[] = [current]) {
  const calls = { remove: 0 };
  const api: ShiftReportApi = {
    async list() {
      return reports;
    },
    async readById(reportId) {
      return reports.find((item) => item.id === reportId) ?? null;
    },
    async read() {
      return current;
    },
    async create() {
      return current;
    },
    async update() {
      return current;
    },
    async remove(reportId) {
      calls.remove += 1;
      const index = reports.findIndex((item) => item.id === reportId);
      if (index >= 0) {
        reports.splice(index, 1);
      }
    },
    async readPhoto(_reportId, slot) {
      if (slot > 4) {
        return null;
      }
      return new Blob([Uint8Array.from([1, 2, 3])], { type: "image/png" });
    },
  };

  return { api, calls, reports };
}

function renderView(api: ShiftReportApi, current: ShiftReport = report) {
  const rootRoute = createRootRoute();
  const viewRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportView,
    component: () => <ShiftReportView carId={carId} reportId={current.id} api={api} carsApi={carsApi} />,
  });
  const editRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportEdit,
    component: () => <p>{shiftReportMessages.edit}</p>,
  });
  const listRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.carReports,
    component: () => <p>{shiftReportMessages.titleForCar(plate)}</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([viewRoute, editRoute, listRoute]),
    history: createMemoryHistory({
      initialEntries: [paths.shiftReportView.replace("$carId", carId).replace("$reportId", current.id)],
    }),
  });

  return { router, ...render(<RouterProvider router={router} />) };
}

afterEach(() => {
  cleanup();
});

describe("shift report view", () => {
  it("показывает числа и фото без подписей и возвращает к списку машины", async () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    let blobIndex = 0;
    URL.createObjectURL = () => {
      blobIndex += 1;
      return `blob:report-photo-${blobIndex}`;
    };
    URL.revokeObjectURL = () => undefined;

    const memory = memoryApi(report);
    const view = renderView(memory.api);

    expect(await screen.findByText(plate)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.dateLabel(new Date(2026, 10, 25)))).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.day)).toBeTruthy();
    const total = screen.getByText(shiftReportMessages.shiftTotal);
    expect(total.closest("div")?.parentElement?.textContent).toContain(shiftReportMessages.moneyAmount(7));
    expect(screen.getByText(shiftReportMessages.yandex)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.mileageForShift)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.fuel)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.cashTips)).toBeTruthy();
    expect(screen.getByText(shiftReportMessages.cashTipsNote)).toBeTruthy();
    expect(screen.getAllByText(shiftReportMessages.moneyAmount(report.mileageEnd - report.mileageStart))).toHaveLength(
      2,
    );
    await waitFor(() => {
      expect(document.querySelectorAll("img")).toHaveLength(4);
    });
    for (const image of document.querySelectorAll("img")) {
      expect(image.getAttribute("alt")).toBe("");
    }

    fireEvent.click(screen.getByRole("link", { name: shiftReportMessages.back }));
    await view.router.load();
    expect(view.router.state.location.pathname).toBe(paths.carReports.replace("$carId", carId));
    expect(await screen.findByText(shiftReportMessages.titleForCar(plate))).toBeTruthy();

    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  it("показывает изменить и удалить только при canEdit", async () => {
    const memory = memoryApi(report);
    renderView(memory.api);
    expect(await screen.findByRole("link", { name: shiftReportMessages.edit })).toBeTruthy();
    expect(screen.getByRole("button", { name: shiftReportMessages.remove })).toBeTruthy();
    cleanup();

    const foreign = { ...report, canEdit: false, canEditCashTips: false, cashTips: null };
    renderView(memoryApi(foreign).api, foreign);
    expect(await screen.findByText(plate)).toBeTruthy();
    expect(screen.queryByRole("link", { name: shiftReportMessages.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: shiftReportMessages.remove })).toBeNull();
  });

  it("отмена удаления оставляет отчёт, подтверждение убирает его из списка", async () => {
    const stored = [{ ...report }];
    const memory = memoryApi(stored[0] as ShiftReport, stored);
    const view = renderView(memory.api);
    expect(await screen.findByRole("button", { name: shiftReportMessages.remove })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.remove }));
    expect(screen.getByText(shiftReportMessages.removeConfirm)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.cancel }));
    expect(screen.queryByText(shiftReportMessages.removeConfirm)).toBeNull();
    expect(memory.calls.remove).toBe(0);
    expect(screen.getByText(shiftReportMessages.shiftTotal)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.remove }));
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.removeConfirmAction }));
    await view.router.load();
    expect(memory.calls.remove).toBe(1);
    expect(view.router.state.location.pathname).toBe(paths.carReports.replace("$carId", carId));
    expect(await screen.findByText(shiftReportMessages.titleForCar(plate))).toBeTruthy();
    expect(memory.reports).toHaveLength(0);
  });
});
