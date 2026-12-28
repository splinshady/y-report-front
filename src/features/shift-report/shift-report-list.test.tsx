import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { type CarsApi } from "../cars/api";
import { paths } from "../../routes/paths";
import { type ShiftReport, type ShiftReportApi } from "./api";
import { shiftReportMessages } from "./messages";
import { reportListPageSize, ShiftReportList } from "./shift-report-list";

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
    fuel: 0,
    cashTips: null,
    canEdit: true,
    canEditCashTips: true,
    ...partial,
  };
}

const carsApi: Pick<CarsApi, "list" | "readPhoto"> = {
  list: async () => [{ id: carId, plate, hasPhoto: true }],
  readPhoto: async () => new Blob([Uint8Array.from([1])], { type: "image/png" }),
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
    async update() {
      throw new Error("unused");
    },
    async remove() {
      throw new Error("unused");
    },
    async readPhoto() {
      return null;
    },
  };
}

function renderList(reports: ShiftReport[]) {
  const rootRoute = createRootRoute({
    component: () => (
      <ShiftReportList carId={carId} api={apiWith(reports)} carsApi={carsApi} today={new Date(2026, 10, 25)} />
    ),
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

    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:car-photo";
    URL.revokeObjectURL = () => undefined;

    try {
      expect(await screen.findByText("21")).toBeTruthy();
      const heading = await screen.findByRole("heading", { name: shiftReportMessages.titleForCar(plate) });
      const create = screen.getByRole("link", { name: shiftReportMessages.create });
      expect(heading.parentElement?.parentElement).toBe(create.parentElement);
      expect(create.parentElement?.className).toContain("justify-between");
      await waitFor(() => {
        expect(heading.parentElement?.querySelector("img")?.getAttribute("src")).toBe("blob:car-photo");
      });
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
    const reportList = screen.getByRole("list", { name: shiftReportMessages.reportList });
    const scroll = reportList.closest("[data-slot=scroll-area-viewport]");
    const pageTitle = screen.getByRole("heading", { name: shiftReportMessages.titleForCar(plate) });
    expect(scroll).toBeTruthy();
    expect(reportList.className).not.toContain("overflow");
    expect(scroll?.contains(pageTitle)).toBe(false);
    expect(scroll?.contains(screen.getByRole("figure", { name: shiftReportMessages.heatmap }))).toBe(true);
    const earningsChart = screen.getByRole("figure", { name: shiftReportMessages.earningsChart });
    const mileageChart = screen.getByRole("figure", { name: shiftReportMessages.mileageChart });
    expect(scroll?.contains(earningsChart)).toBe(true);
    expect(earningsChart.parentElement).toBe(mileageChart.parentElement);
    expect(earningsChart.parentElement?.className).toContain("grid-cols-2");
    for (const item of within(reportList).getAllByRole("listitem")) {
      expect(item.className).toContain("shrink-0");
    }
    expect(screen.getByText("20")).toBeTruthy();
    expect(
      within(reportList).getAllByText(shiftReportMessages.dateMonthShort(new Date(2026, 10, 21))),
    ).toHaveLength(2);
    const heatScroll = document.querySelector("[data-heat-scroll]");
    expect(heatScroll?.getAttribute("data-slot")).toBe("scroll-area");
    expect(heatScroll?.querySelector("[data-slot=scroll-area-viewport]")).toBeTruthy();
    expect(heatScroll?.className).toContain("min-w-0");
    expect(screen.queryByText("1400+")).toBeNull();
    expect(document.querySelector('[data-date="2026-11-21"]')?.getAttribute("data-heat")).toBe("pale");
    expect(document.querySelector('[data-date="2026-11-19"]')?.getAttribute("data-heat")).toBe("empty");
    expect(within(reportList).getByText("Анна")).toBeTruthy();
    expect(within(reportList).getByText("Борис")).toBeTruthy();
    expect(within(reportList).getByText("Виктор")).toBeTruthy();
    await waitFor(() => {
      expect(earningsChart.querySelector('[data-driver="Анна"][data-date="2026-11-21"]')?.getAttribute("data-value")).toBe("11");
    });
    expect(earningsChart.querySelector('[data-driver="Борис"][data-date="2026-11-21"]')?.getAttribute("data-value")).toBe("8");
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

  it("неделя оставляет на графике только смены этой недели", async () => {
    renderList([
      report({
        id: "before",
        date: "2026-11-21",
        shift: "day",
        wash: 0,
        shiftTotal: 11,
        driver: { name: "Анна", image: null },
      }),
      report({
        id: "inside",
        date: "2026-11-25",
        shift: "day",
        wash: 0,
        shiftTotal: 4,
        driver: { name: "Анна", image: null },
      }),
    ]);

    const earnings = await screen.findByRole("figure", { name: shiftReportMessages.earningsChart });
    await waitFor(() => {
      expect(earnings.querySelector('[data-date="2026-11-21"]')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.periodWeek }));
    expect(earnings.querySelector('[data-date="2026-11-21"]')).toBeNull();
    expect(earnings.querySelector('[data-date="2026-11-25"]')?.getAttribute("data-value")).toBe("4");
    expect(screen.getByRole("button", { name: shiftReportMessages.periodWeek }).getAttribute("aria-pressed")).toBe("true");
  });

  it("подгружает следующие даты, когда список докрутили", async () => {
    renderList(
      Array.from({ length: reportListPageSize + 1 }, (_, index) => {
        const day = String(index + 1).padStart(2, "0");
        return report({
          id: `page-${day}`,
          date: `2026-10-${day}`,
          shift: "day",
          wash: 0,
          shiftTotal: index + 1,
          driver: { name: "Анна", image: null },
        });
      }),
    );

    const newest = shiftReportMessages.openAria(new Date(2026, 9, reportListPageSize + 1), "day");
    const oldest = shiftReportMessages.openAria(new Date(2026, 9, 1), "day");
    expect(await screen.findByRole("link", { name: newest })).toBeTruthy();
    expect(screen.queryByRole("link", { name: oldest })).toBeNull();

    const viewport = document.querySelector("[data-slot=scroll-area-viewport]");
    expect(viewport).toBeTruthy();
    Object.defineProperty(viewport, "scrollHeight", { configurable: true, value: 2000 });
    Object.defineProperty(viewport, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(viewport, "scrollTop", { configurable: true, value: 1700 });
    viewport?.dispatchEvent(new Event("scroll"));
    expect(await screen.findByRole("link", { name: oldest })).toBeTruthy();
  });
});
