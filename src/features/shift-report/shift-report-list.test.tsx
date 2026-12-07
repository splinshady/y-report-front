import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { type CarsApi } from "../cars/api";
import { paths } from "../../routes/paths";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { shiftReportMessages } from "./messages";
import { ShiftReportList } from "./shift-report-list";

const carId = "car-1";
const plate = "А777АА77";

function report(partial: Pick<ShiftReport, "id" | "date" | "shift" | "wash" | "shiftTotal" | "driver">): ShiftReport {
  return {
    carId,
    mileageStart: 0,
    mileageEnd: 0,
    cashless: 0,
    cash: 0,
    discount: 0,
    tip: 0,
    lineTime: 0,
    cashStart: 0,
    cashEnd: 0,
    ...partial,
  };
}

const carsApi: Pick<CarsApi, "list"> = {
  list: async () => [{ id: carId, plate, hasPhoto: false }],
};

function apiWith(reports: ShiftReport[]): ShiftReportApi {
  return {
    async list() {
      return reports;
    },
    async readById() {
      return null;
    },
    async read() {
      return null;
    },
    async create() {
      throw new Error("unused");
    },
    async readPhoto() {
      return null;
    },
  };
}

function renderList(reports: ShiftReport[]) {
  const rootRoute = createRootRoute({
    component: () => <ShiftReportList carId={carId} api={apiWith(reports)} carsApi={carsApi} />,
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => null,
  });
  const createRoutePage = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportCreate,
    component: () => null,
  });
  const viewRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.shiftReportView,
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, createRoutePage, viewRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return render(<RouterProvider router={router} />);
}

afterEach(() => {
  cleanup();
});

describe("ShiftReportList", () => {
  it("в одной дате показывает только существующие смены", async () => {
    renderList([
      report({
        id: "day",
        date: "2026-11-21",
        shift: "day",
        wash: 1,
        shiftTotal: 11,
        driver: { name: "Анна", image: null },
      }),
      report({
        id: "night",
        date: "2026-11-21",
        shift: "night",
        wash: 0,
        shiftTotal: 8,
        driver: { name: "Борис", image: null },
      }),
      report({
        id: "only-night",
        date: "2026-11-20",
        shift: "night",
        wash: 0,
        shiftTotal: 5,
        driver: { name: "Виктор", image: null },
      }),
    ]);

    expect(await screen.findByText("21")).toBeTruthy();
    expect(screen.getByRole("list").className).toContain("overflow-y-auto");
    for (const item of screen.getAllByRole("listitem")) {
      expect(item.className).toContain("shrink-0");
    }
    expect(screen.getByText("20")).toBeTruthy();
    expect(screen.getAllByText(shiftReportMessages.dateMonthShort(new Date(2026, 10, 21)))).toHaveLength(2);
    expect(screen.getByText("Анна")).toBeTruthy();
    expect(screen.getByText("Борис")).toBeTruthy();
    expect(screen.getByText("Виктор")).toBeTruthy();
    expect(screen.getAllByText(shiftReportMessages.day)).toHaveLength(1);
    expect(screen.getAllByText(shiftReportMessages.night)).toHaveLength(2);
    const dayLink = screen.getByRole("link", { name: shiftReportMessages.openAria(new Date(2026, 10, 21), "day") });
    const nightLink = screen.getByRole("link", { name: shiftReportMessages.openAria(new Date(2026, 10, 21), "night") });
    const onlyNightLink = screen.getByRole("link", { name: shiftReportMessages.openAria(new Date(2026, 10, 20), "night") });
    expect(dayLink.querySelector("[data-shift-scene='day']")?.className).toContain("bg-shift-day-sky");
    expect(nightLink.querySelector("[data-shift-scene='night']")?.className).toContain("bg-shift-night-sky");
    expect(onlyNightLink.querySelector("[data-shift-scene='night']")?.className).toContain("bg-shift-night-sky");
    expect(dayLink.querySelector("[data-shift-scene='night']")).toBeNull();
    expect(screen.queryByRole("link", { name: shiftReportMessages.openAria(new Date(2026, 10, 20), "day") })).toBeNull();
    expect(
      screen.getByLabelText(shiftReportMessages.dayTotalAria(new Date(2026, 10, 21), 19)),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(shiftReportMessages.dayTotalAria(new Date(2026, 10, 20), 5)),
    ).toBeTruthy();
  });
});
