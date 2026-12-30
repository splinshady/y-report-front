import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { paths } from "../../routes/paths";
import { type Car, type CarsApi } from "../cars/api";
import { carsMessages } from "../cars/messages";
import { type ScheduleApi, type ScheduleRequest } from "./api";
import { scheduleMessages } from "./messages";
import { SchedulePage, scheduleMonthCount } from "./schedule-page";
import { dateKey } from "./selection";

const today = new Date(2026, 10, 25);
const creatorName = "Анна";
const approverName = "Борис";
const defaultCarId = "car-1";
const defaultPlate = "А777АА77";

function createMemoryCars(initial: Car[] = [{ id: defaultCarId, plate: defaultPlate, hasPhoto: false }]): CarsApi {
  let cars = initial.map((car) => ({ ...car }));

  return {
    list: async () => cars.map((car) => ({ ...car })),
    create: async ({ plate, photo }) => {
      const car = { id: `car-${cars.length + 1}`, plate, hasPhoto: photo != null };
      cars = [...cars, car];
      return { ...car };
    },
    update: async (carId, input) => {
      const car = cars.find((item) => item.id === carId);
      if (!car) {
        throw new Error("missing");
      }
      car.plate = input.plate;
      if (input.photo.state === "replace") {
        car.hasPhoto = true;
      }
      if (input.photo.state === "remove") {
        car.hasPhoto = false;
      }
      return { ...car };
    },
    remove: async (carId) => {
      cars = cars.filter((item) => item.id !== carId);
    },
    readPhoto: async () => null,
  };
}

function createMemoryApi(initial: ScheduleRequest[] = []): ScheduleApi {
  let requests = initial.map((request) => structuredClone(request));

  return {
    load: async (carId) =>
      requests.filter((request) => request.carId === carId).map((request) => structuredClone(request)),
    create: async (carId, days) => {
      const request: ScheduleRequest = {
        id: `request-${requests.length + 1}`,
        taxiParkId: "default",
        carId,
        status: "requested",
        createdBy: { id: "creator", name: creatorName },
        approvedBy: null,
        rejectedBy: null,
        hasReport: false,
        days,
      };
      requests = [...requests, request];
      return structuredClone(request);
    },
    update: async (requestId: string, days) => {
      const request = requests.find((item) => item.id === requestId);
      if (!request || request.hasReport || (request.status !== "requested" && request.status !== "approved")) {
        throw new Error("none");
      }

      const updated: ScheduleRequest = {
        ...request,
        status: "requested",
        approvedBy: null,
        days,
      };
      requests = requests.map((item) => (item.id === requestId ? updated : item));
      return structuredClone(updated);
    },
    approve: async (requestId: string) => {
      const request = requests.find((item) => item.id === requestId);
      if (!request || request.status !== "requested") {
        throw new Error("none");
      }

      const updated: ScheduleRequest = {
        ...request,
        status: "approved",
        approvedBy: { id: "approver", name: approverName },
      };
      requests = requests.map((item) => (item.id === requestId ? updated : item));
      return structuredClone(updated);
    },
    reject: async (requestId: string) => {
      const request = requests.find((item) => item.id === requestId);
      if (!request || request.status === "rejected") {
        throw new Error("none");
      }

      const updated: ScheduleRequest = {
        ...request,
        status: "rejected",
        rejectedBy: { id: "approver", name: approverName },
        hasReport: false,
      };
      requests = requests.map((item) => (item.id === requestId ? updated : item));
      return structuredClone(updated);
    },
    remove: async (requestId: string) => {
      const request = requests.find((item) => item.id === requestId);
      if (!request) {
        throw new Error("missing");
      }
      if (request.hasReport) {
        throw new Error("conflict");
      }

      requests = requests.filter((item) => item.id !== requestId);
    },
  };
}

function renderInRouter(node: ReactNode) {
  const handle: { setNode: (next: ReactNode) => void } = { setNode: () => undefined };

  function Host() {
    const [current, setCurrent] = useState(node);
    handle.setNode = setCurrent;
    return <>{current}</>;
  }

  const rootRoute = createRootRoute();
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: Host,
  });
  const scheduleListRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.schedule,
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([indexRoute, scheduleListRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  return { router, setNode: (next: ReactNode) => handle.setNode(next) };
}

async function renderSchedule(
  api: ScheduleApi = createMemoryApi(),
  canApprove = true,
  carsApi: CarsApi = createMemoryCars(),
  carId = defaultCarId,
  currentUserId = "creator",
) {
  const page = (
    <SchedulePage
      today={today}
      api={api}
      carsApi={carsApi}
      canApprove={canApprove}
      currentUserId={currentUserId}
      carId={carId}
    />
  );
  const host = renderInRouter(page);
  const view = render(<RouterProvider router={host.router} />);
  await act(async () => {
    await host.router.load();
    for (let step = 0; step < 8; step += 1) {
      await Promise.resolve();
    }
  });
  return {
    ...view,
    rerender: (node: ReactNode) => {
      act(() => {
        host.setNode(node);
      });
    },
  };
}

async function settle() {
  await act(async () => {
    for (let step = 0; step < 8; step += 1) {
      await Promise.resolve();
    }
  });
}

function dayButton(date: Date) {
  return screen.getByRole("button", { name: scheduleMessages.dayLabel(date) });
}

function modeButton(name: string) {
  return screen.getByRole("button", { name });
}

function shiftSwitch() {
  return screen.getByRole("switch", { name: `${scheduleMessages.day} / ${scheduleMessages.night}` });
}

function selectShift(shift: "day" | "night") {
  const nightOn = shiftSwitch().getAttribute("aria-checked") === "true";
  if (shift === "night" && !nightOn) {
    fireEvent.click(shiftSwitch());
  }
  if (shift === "day" && nightOn) {
    fireEvent.click(shiftSwitch());
  }
}

function calendars() {
  return [...document.querySelectorAll<HTMLElement>("[data-slot=calendar]")];
}

function overviewCell(date: Date) {
  const overview = calendars()[1];
  if (!overview) {
    throw new Error("missing overview");
  }
  const cell = overview.querySelector<HTMLElement>(`[data-day="${dateKey(date)}"]`);
  if (!cell) {
    throw new Error("missing overview day");
  }
  return cell;
}

function visibleMonth(): { year: number; monthIndex: number } {
  for (let year = 2020; year <= 2035; year += 1) {
    for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
      if (screen.queryAllByText(scheduleMessages.monthLabel(year, monthIndex)).length > 0) {
        return { year, monthIndex };
      }
    }
  }

  throw new Error("month");
}

function showMonth(year: number, monthIndex: number) {
  const current = visibleMonth();
  const delta = (year - current.year) * 12 + (monthIndex - current.monthIndex);
  const button = modeButton(delta >= 0 ? scheduleMessages.nextMonth : scheduleMessages.previousMonth);
  for (let step = 0; step < Math.abs(delta); step += 1) {
    fireEvent.click(button);
  }
}

describe("scheduleMonthCount", () => {
  it("добавляет месяцы, когда в полосе есть место", () => {
    expect(scheduleMonthCount(390)).toBe(1);
    expect(scheduleMonthCount(800)).toBe(1);
    expect(scheduleMonthCount(1147)).toBe(2);
    expect(scheduleMonthCount(1504)).toBe(3);
  });
});

describe("SchedulePage", () => {
  afterEach(() => {
    cleanup();
    HTMLElement.prototype.scrollIntoView = function scrollIntoView() {};
  });

  it("прошедший день ставит смену, сегодня ставит день и повтор снимает", async () => {
    await renderSchedule();

    expect(screen.getByRole("heading", { name: scheduleMessages.titleForCar(defaultPlate) })).toBeTruthy();
    expect(screen.getByRole("link", { name: scheduleMessages.back }).getAttribute("href")).toBe(paths.schedule);
    expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();
    expect(document.querySelector("[data-slot=calendar]")).toBeTruthy();

    const past = dayButton(new Date(2026, 10, 24));
    expect((past as HTMLButtonElement).disabled).toBe(false);
    expect(past.textContent).toBe("24");
    fireEvent.click(past);
    expect(dayButton(new Date(2026, 10, 24)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 24)).className).not.toContain("bg-tile-lilac");
    fireEvent.click(dayButton(new Date(2026, 10, 24)));
    expect(dayButton(new Date(2026, 10, 24)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 24)).className).not.toContain("bg-tile-lilac");

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 20)));
    fireEvent.click(dayButton(new Date(2026, 10, 22)));
    expect(modeButton(scheduleMessages.period).getAttribute("aria-pressed")).toBe("false");
    expect(dayButton(new Date(2026, 10, 20)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 21)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 22)).className).toContain("bg-tile-blue");

    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();
    expect(dayButton(new Date(2026, 10, 20)).className).toContain("bg-tile-sage");
    expect(
      screen.getByText(scheduleMessages.periodLine(new Date(2026, 10, 20), new Date(2026, 10, 22), "day")),
    ).toBeTruthy();

    const todayButton = dayButton(today);
    expect((todayButton as HTMLButtonElement).disabled).toBe(false);
    expect(todayButton.className).toContain("min-h-touch");
    expect(todayButton.className).not.toContain("bg-link");
    expect(todayButton.className).not.toContain("bg-tile-blue");

    fireEvent.click(todayButton);
    expect(dayButton(today).className).toContain("bg-tile-blue");
    expect(dayButton(today).className).not.toContain("bg-tile-lilac");

    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(dayButton(today).className).not.toContain("bg-tile-lilac");
  });

  it("на одну дату ставятся обе смены, период не снимает другую", async () => {
    await renderSchedule();

    expect(shiftSwitch().getAttribute("aria-checked")).toBe("false");
    expect(shiftSwitch().closest("div")?.className).toContain("min-h-touch");
    expect(screen.getByText(scheduleMessages.day)).toBeTruthy();
    expect(screen.getByText(scheduleMessages.night)).toBeTruthy();

    fireEvent.click(dayButton(today));
    selectShift("night");
    expect(shiftSwitch().getAttribute("aria-checked")).toBe("true");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(dayButton(today).className).not.toContain("bg-tile-lilac");

    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("bg-tile-lilac");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");

    selectShift("day");
    expect(dayButton(today).className).toContain("bg-tile-blue");
    expect(dayButton(today).className).not.toContain("bg-tile-lilac");

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    fireEvent.click(dayButton(new Date(2026, 10, 27)));
    expect(modeButton(scheduleMessages.period).getAttribute("aria-pressed")).toBe("false");
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 27)).className).toContain("bg-tile-blue");
    expect(dayButton(today).className).toContain("bg-tile-blue");

    selectShift("night");
    expect(dayButton(today).className).toContain("bg-tile-lilac");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-lilac");

    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).not.toContain("bg-tile-lilac");
    selectShift("day");
    expect(dayButton(today).className).toContain("bg-tile-blue");
  });

  it("переключает только текущий и следующий месяц", async () => {
    await renderSchedule();

    expect(screen.queryByRole("button", { name: scheduleMessages.monthLabel(2026, 10) })).toBeNull();
    expect(screen.queryByRole("button", { name: scheduleMessages.monthLabel(2026, 11) })).toBeNull();
    expect(screen.getAllByText(scheduleMessages.monthLabel(2026, 10)).length).toBeGreaterThan(0);

    fireEvent.click(modeButton(scheduleMessages.nextMonth));
    expect(screen.getAllByText(scheduleMessages.monthLabel(2026, 11)).length).toBeGreaterThan(0);
    expect((dayButton(new Date(2026, 11, 1)) as HTMLButtonElement).disabled).toBe(false);
    expect((dayButton(new Date(2027, 0, 1)) as HTMLButtonElement).disabled).toBe(true);
  });

  it("период не начинается с недоступного дня и не заканчивается им", async () => {
    await renderSchedule();

    const period = modeButton(scheduleMessages.period);
    expect(period.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(period);

    showMonth(2027, 0);
    fireEvent.click(dayButton(new Date(2027, 0, 1)));
    fireEvent.click(dayButton(new Date(2027, 0, 2)));
    expect(period.getAttribute("aria-pressed")).toBe("true");
    expect(dayButton(new Date(2027, 0, 1)).className).not.toContain("ring-foreground");
    expect(dayButton(new Date(2027, 0, 1)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2027, 0, 2)).getAttribute("aria-pressed")).not.toBe("true");

    showMonth(2026, 10);
    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("ring-foreground");
    expect(dayButton(today).getAttribute("aria-pressed")).toBe("true");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");

    showMonth(2027, 0);
    fireEvent.click(dayButton(new Date(2027, 0, 1)));
    expect(period.getAttribute("aria-pressed")).toBe("true");
    showMonth(2026, 10);
    expect(dayButton(today).className).toContain("ring-foreground");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-blue");
  });

  it("период с 25 по 27 ноября ставит день и выключает режим", async () => {
    await renderSchedule();

    const period = modeButton(scheduleMessages.period);
    fireEvent.click(period);
    fireEvent.click(dayButton(new Date(2026, 10, 25)));
    fireEvent.click(dayButton(new Date(2026, 10, 27)));

    expect(period.getAttribute("aria-pressed")).toBe("false");

    for (const dayOfMonth of [25, 26, 27]) {
      const button = dayButton(new Date(2026, 10, dayOfMonth));
      expect(button.className).toContain("bg-tile-blue");
      expect(button.className).not.toContain("bg-tile-lilac");
      expect(button.getAttribute("aria-pressed")).not.toBe("true");
    }

    expect(dayButton(new Date(2026, 10, 28)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 24)).className).not.toContain("bg-tile-blue");
  });

  it("созданный период наводится и нажимается целиком", async () => {
    await renderSchedule();

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 25)));
    fireEvent.click(dayButton(new Date(2026, 10, 27)));

    const start = dayButton(new Date(2026, 10, 25));
    const middle = dayButton(new Date(2026, 10, 26));
    const end = dayButton(new Date(2026, 10, 27));
    const next = dayButton(new Date(2026, 10, 28));
    expect(start.getAttribute("data-period")).toBe(middle.getAttribute("data-period"));
    expect(end.getAttribute("data-period")).toBe(middle.getAttribute("data-period"));
    expect(next.getAttribute("data-period")).toBeNull();

    expect(start.className).toContain("rounded-l-xl");
    expect(middle.className).toContain("rounded-none");
    expect(end.className).toContain("rounded-r-xl");

    expect(middle.getAttribute("data-period")).toBeTruthy();
    fireEvent.pointerEnter(middle);
    expect(dayButton(new Date(2026, 10, 25)).getAttribute("data-period-state")).toBe("hover");
    expect(dayButton(new Date(2026, 10, 26)).getAttribute("data-period-state")).toBe("hover");
    expect(dayButton(new Date(2026, 10, 27)).getAttribute("data-period-state")).toBe("hover");
    expect(dayButton(new Date(2026, 10, 28)).getAttribute("data-period-state")).toBeNull();
    fireEvent.pointerDown(middle);
    expect(dayButton(new Date(2026, 10, 25)).getAttribute("data-period-state")).toBe("press");
    expect(middle.className).not.toContain("ring-accent");

    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    expect(dayButton(new Date(2026, 10, 25)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 27)).className).not.toContain("bg-tile-blue");
  });

  it("период заполняет от ранней даты, если вторая раньше", async () => {
    await renderSchedule();

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 27)));
    fireEvent.click(dayButton(new Date(2026, 10, 25)));

    expect(modeButton(scheduleMessages.period).getAttribute("aria-pressed")).toBe("false");

    for (const dayOfMonth of [25, 26, 27]) {
      expect(dayButton(new Date(2026, 10, dayOfMonth)).className).toContain("bg-tile-blue");
    }
  });

  it("выключение периода до второго нажатия сбрасывает начало", async () => {
    await renderSchedule();

    const period = modeButton(scheduleMessages.period);
    fireEvent.click(period);
    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("ring-foreground");

    fireEvent.click(period);
    expect(period.getAttribute("aria-pressed")).toBe("false");
    expect(dayButton(today).className).not.toContain("ring-foreground");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");

    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("bg-tile-blue");
    expect(period.getAttribute("aria-pressed")).toBe("false");
  });

  it("период с 30 ноября по 2 декабря заполняет эти дни и не трогает 24 ноября", async () => {
    await renderSchedule();

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 30)));
    showMonth(2026, 11);
    fireEvent.click(dayButton(new Date(2026, 11, 2)));

    expect(modeButton(scheduleMessages.period).getAttribute("aria-pressed")).toBe("false");
    expect(dayButton(new Date(2026, 11, 1)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 11, 2)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 11, 3)).className).not.toContain("bg-tile-blue");

    showMonth(2026, 10);
    expect(dayButton(new Date(2026, 10, 30)).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 29)).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 24)).className).not.toContain("bg-tile-blue");
    expect((dayButton(new Date(2026, 10, 24)) as HTMLButtonElement).disabled).toBe(false);
  });

  it("создание запроса красит дни и пишет их в список, утверждение меняет цвет", async () => {
    await renderSchedule();

    const create = modeButton(scheduleMessages.createRequest);
    expect((create as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: scheduleMessages.confirm })).toBeNull();
    expect(create.className).toContain("min-h-touch");
    expect(create.className).toContain("bg-primary");
    expect(create.className).toContain("max-w-full");
    expect(create.className).not.toContain("bg-link");
    expect(create.getAttribute("aria-label")).toBe(scheduleMessages.createRequest);
    expect(create.querySelector(".sm\\:hidden")?.textContent).toBe(scheduleMessages.createRequestShort);
    expect(create.querySelector(".hidden.sm\\:inline")?.textContent).toBe(scheduleMessages.createRequest);

    fireEvent.click(dayButton(today));
    selectShift("night");
    fireEvent.click(dayButton(new Date(2026, 10, 26)));

    expect((create as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(create);
    await settle();

    const nightCell = dayButton(new Date(2026, 10, 26));
    expect(dayButton(today).className).not.toContain("bg-tile-sage");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(nightCell.className).toContain("bg-tile-rose");
    expect(nightCell.className).not.toContain("bg-tile-lilac");
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();

    const nightLine = screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night"));
    expect(nightLine.className).toContain("bg-tile-rose");
    expect(screen.getAllByText(scheduleMessages.peopleLine(creatorName, null))).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: scheduleMessages.confirm })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: scheduleMessages.reject })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: scheduleMessages.remove })).toHaveLength(1);
    const requests = screen.getByRole("list", { name: scheduleMessages.requests });
    expect(requests.closest("[data-slot=scroll-area]")).toBeNull();
    expect(document.querySelector("[data-slot=scroll-area]")).toBeNull();
    expect(requests.className).toContain("grid");
    expect(requests.className).toContain("md:grid-cols-2");
    const workspace = requests.parentElement;
    const band = workspace?.querySelector("[class*='bg-muted']");
    expect(band?.className).toContain("rounded-2xl");
    expect(band?.querySelectorAll("[data-slot=calendar]")).toHaveLength(2);
    expect(band?.contains(modeButton(scheduleMessages.period))).toBe(true);
    expect(band?.contains(screen.getByRole("combobox", { name: scheduleMessages.people }))).toBe(true);
    expect(band?.contains(create)).toBe(true);
    expect(modeButton(scheduleMessages.period).closest(".flex-nowrap")?.contains(create)).toBe(true);
    expect(modeButton(scheduleMessages.period).closest(".flex-nowrap")?.className).toContain("max-w-full");
    expect(modeButton(scheduleMessages.period).closest(".flex-nowrap")?.className).toContain("min-w-0");
    expect(workspace?.querySelector("[class*='sticky']")).toBeNull();
    expect(workspace?.querySelector("[class*='overflow-y']")).toBeNull();
    expect(workspace?.querySelectorAll("[data-slot=calendar]")).toHaveLength(2);
    expect(requests.closest("section")?.contains(create)).toBe(true);

    fireEvent.click(nightCell);
    expect(nightLine.closest("li")?.getAttribute("aria-current")).toBe("true");
    expect(nightLine.closest("li")?.className).toContain("bg-accent");
    expect(nightCell.className).toContain("bg-tile-rose");
    expect((create as HTMLButtonElement).disabled).toBe(true);

    selectShift("day");
    expect(dayButton(today).className).toContain("bg-tile-sage");
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-rose");
    expect(screen.queryByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night"))).toBeNull();
    const dayLine = screen.getByText(scheduleMessages.requestLine(today, "day"));
    expect(dayLine.className).toContain("bg-tile-sage");

    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("bg-tile-sage");

    const dayRequest = dayLine.closest("li");
    fireEvent.click(within(dayRequest as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }));
    await settle();
    expect(dayButton(today).className).toContain("bg-approved-day");
    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    expect(screen.getByText(scheduleMessages.requestLine(today, "day")).className).toContain("bg-approved-day");
    expect(screen.getByText(scheduleMessages.peopleLine(creatorName, approverName))).toBeTruthy();
    const approvedRequest = screen.getByText(scheduleMessages.requestLine(today, "day")).closest("li");
    expect(
      (within(approvedRequest as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    selectShift("night");
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-tile-rose");
    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.pendingTab }));
    const nightRequest = screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night")).closest("li");
    fireEvent.click(within(nightRequest as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }));
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-approved-night");
    expect(screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night")).className).toContain(
      "bg-approved-night",
    );
    expect(screen.getByText(scheduleMessages.peopleLine(creatorName, approverName))).toBeTruthy();
    const confirmedNight = screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night")).closest("li");
    expect(
      (within(confirmedNight as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.click(dayButton(new Date(2026, 10, 27)));
    expect(dayButton(new Date(2026, 10, 27)).className).toContain("bg-tile-lilac");
    expect(screen.queryByText(scheduleMessages.requestLine(new Date(2026, 10, 27), "night"))).toBeNull();

    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-approved-night");

    selectShift("day");
    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("bg-approved-day");
    expect(screen.queryByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night"))).toBeNull();
  });

  it("клик по дню запроса прокручивает список и подсвечивает выбранный пункт", async () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;

    await renderSchedule();
    fireEvent.click(dayButton(today));
    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();

    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    const first = screen.getByText(scheduleMessages.requestLine(today, "day")).closest("li");
    const second = screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "day")).closest("li");
    expect(second?.getAttribute("aria-current")).toBe("true");
    expect(second?.className).toContain("bg-accent");
    expect(first?.getAttribute("aria-current")).toBeNull();
    expect(first?.className).toContain("bg-card");
    expect(first?.className).not.toMatch(/(?:^|\s)bg-accent(?:\s|$)/);
    expect(scrollIntoView).toHaveBeenCalled();

    fireEvent.click(dayButton(today));
    expect(screen.getByText(scheduleMessages.requestLine(today, "day")).closest("li")?.getAttribute("aria-current")).toBe(
      "true",
    );
    expect(
      screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "day")).closest("li")?.getAttribute("aria-current"),
    ).toBeNull();
  });

  it("клик по сохранённому периоду подсвечивает пункт в списке", async () => {
    await renderSchedule();

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 25)));
    fireEvent.click(dayButton(new Date(2026, 10, 27)));
    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();

    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    const item = screen.getByText(scheduleMessages.periodLine(new Date(2026, 10, 25), new Date(2026, 10, 27), "day")).closest("li");
    expect(item?.getAttribute("aria-current")).toBe("true");
    expect(item?.className).toContain("bg-accent");
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-tile-sage");
  });

  it("прошедшие месяцы назначаются, месяцы после следующего только смотрятся", async () => {
    await renderSchedule();

    const previous = modeButton(scheduleMessages.previousMonth);
    expect(previous.className).toContain("min-h-touch");
    expect((previous as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByRole("columnheader")).toBeNull();

    fireEvent.click(previous);
    expect(screen.getAllByText(scheduleMessages.monthLabel(2026, 9)).length).toBeGreaterThan(0);
    const october = dayButton(new Date(2026, 9, 31));
    expect((october as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(october);
    expect(dayButton(new Date(2026, 9, 31)).className).toContain("bg-tile-blue");

    fireEvent.click(modeButton(scheduleMessages.nextMonth));
    fireEvent.click(modeButton(scheduleMessages.nextMonth));
    fireEvent.click(modeButton(scheduleMessages.nextMonth));
    expect(screen.getAllByText(scheduleMessages.monthLabel(2027, 0)).length).toBeGreaterThan(0);
    const january = dayButton(new Date(2027, 0, 1));
    expect((january as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(january);
    expect(january.className).not.toContain("bg-tile-blue");
  });

  it("день запроса не начинает период, а список хранит дни другого месяца", async () => {
    await renderSchedule();

    fireEvent.click(modeButton(scheduleMessages.period));
    fireEvent.click(dayButton(new Date(2026, 10, 30)));
    showMonth(2026, 11);
    fireEvent.click(dayButton(new Date(2026, 11, 2)));
    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();

    const request = screen.getByRole("listitem");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    const periodLabel = scheduleMessages.periodLine(new Date(2026, 10, 30), new Date(2026, 11, 2), "day");
    expect(periodLabel).toBe("30 ноября - 2 декабря, День");
    expect(request.textContent).toContain(periodLabel);
    expect(request.textContent).not.toContain(scheduleMessages.requestLine(new Date(2026, 11, 1), "day"));
    expect(request.textContent).toContain(scheduleMessages.peopleLine(creatorName, null));
    expect(within(request).getAllByRole("button", { name: scheduleMessages.confirm })).toHaveLength(1);
    expect(within(request).getAllByRole("button", { name: scheduleMessages.reject })).toHaveLength(1);
    expect(within(request).getAllByRole("button", { name: scheduleMessages.remove })).toHaveLength(1);
    expect(screen.getByText(periodLabel).className).toContain("bg-tile-sage");
    const requestText = request.textContent;

    showMonth(2026, 10);
    const period = modeButton(scheduleMessages.period);
    const requested = dayButton(new Date(2026, 10, 30));
    fireEvent.click(period);
    fireEvent.click(requested);
    expect(period.getAttribute("aria-pressed")).toBe("true");
    expect(requested.className).not.toContain("ring-foreground");
    expect(requested.getAttribute("aria-pressed")).not.toBe("true");
    expect(requested.className).toContain("bg-tile-sage");

    fireEvent.click(dayButton(new Date(2026, 10, 28)));
    fireEvent.click(requested);
    expect(period.getAttribute("aria-pressed")).toBe("true");
    expect(dayButton(new Date(2026, 10, 28)).className).toContain("ring-foreground");
    expect(dayButton(new Date(2026, 10, 29)).className).not.toContain("bg-tile-blue");
    expect(screen.getByRole("listitem").textContent).toBe(requestText);
  });

  it("показывает создателя и утвердившего сохранённой заявки", async () => {
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "approved",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: { id: "approver", name: approverName },
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
    );

    expect(dayButton(today).className).toContain("bg-approved-day");
    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    const saved = screen.getByRole("listitem");
    expect(saved.textContent).toContain(scheduleMessages.requestLine(today, "day"));
    expect(saved.textContent).toContain(scheduleMessages.peopleLine(creatorName, approverName));
    expect(within(saved).getByRole("button", { name: scheduleMessages.confirm })).toBeTruthy();
    expect(within(saved).getByRole("button", { name: scheduleMessages.reject })).toBeTruthy();
    expect(within(saved).getByRole("button", { name: scheduleMessages.remove })).toBeTruthy();
  });

  it("работник не видит подтверждение, отклонение и удаление остаются", async () => {
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "park-1",
          carId: defaultCarId,
          status: "requested",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: null,
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
      false,
    );

    expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();

    const request = screen.getByRole("listitem");
    expect(within(request).queryByRole("button", { name: scheduleMessages.confirm })).toBeNull();
    expect(within(request).getByRole("button", { name: scheduleMessages.reject })).toBeTruthy();
    expect(within(request).getByRole("button", { name: scheduleMessages.remove })).toBeTruthy();

    fireEvent.click(within(request).getByRole("button", { name: scheduleMessages.reject }));
    await settle();
    expect(screen.getByText(scheduleMessages.peopleLine(creatorName, null, approverName))).toBeTruthy();
    expect(screen.queryByRole("button", { name: scheduleMessages.confirm })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.remove }));
    expect(screen.getByRole("alertdialog", { name: scheduleMessages.deleteConfirm })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("alertdialog", { name: scheduleMessages.deleteConfirm })).getByRole("button", {
        name: scheduleMessages.confirm,
      }),
    );
    await settle();
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  it("календарь открывается у выбранной машины и заявка остаётся на ней", async () => {
    const firstPlate = "А111АА11";
    const secondPlate = "В222ВВ22";
    const api = createMemoryApi();
    const carsApi = createMemoryCars([
      { id: "car-1", plate: firstPlate, hasPhoto: false },
      { id: "car-2", plate: secondPlate, hasPhoto: false },
    ]);
    const props = {
      today,
      api,
      carsApi,
      canApprove: true,
      currentUserId: "creator",
    };
    const { rerender } = await renderSchedule(api, true, carsApi, "car-1");

    expect(screen.getByRole("heading", { name: scheduleMessages.titleForCar(firstPlate) })).toBeTruthy();
    expect(screen.queryByRole("button", { name: secondPlate })).toBeNull();
    fireEvent.click(dayButton(today));
    expect(dayButton(today).className).toContain("bg-tile-blue");

    rerender(<SchedulePage {...props} carId="car-2" />);
    await settle();
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();

    fireEvent.click(dayButton(today));
    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();

    rerender(<SchedulePage {...props} carId="car-1" />);
    await settle();
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();
    expect(dayButton(today).className).not.toContain("bg-tile-sage");

    rerender(<SchedulePage {...props} carId="car-2" />);
    await settle();
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
    expect(dayButton(today).className).toContain("bg-tile-sage");
  });

  it("у выбранной машины нет добавления, сохранения и удаления", async () => {
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "requested",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: null,
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
    );

    expect(screen.getByRole("heading", { name: scheduleMessages.titleForCar(defaultPlate) })).toBeTruthy();
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
    expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();
  });

  it("маленький календарь показывает только подтверждённые смены точками и не меняет расписание", async () => {
    await renderSchedule();

    const [main, overview] = calendars();
    expect(calendars()).toHaveLength(2);
    expect(main?.className).toContain("[--cell-size:var(--spacing-touch)]");
    expect(main?.className).toContain("flex-1");
    expect(main?.parentElement?.className).toContain("min-w-0");
    expect(main?.parentElement?.className).toContain("flex-1");
    expect(overview?.className).toContain("shrink-0");
    expect(overview?.className).toContain("[--cell-size:2.5rem]");
    expect(overview?.querySelector("button")).toBeNull();
    expect(dayButton(today).className).toContain("min-h-touch");
    for (const label of scheduleMessages.weekdays) {
      expect(overview?.textContent).toContain(label);
    }
    expect(overview?.textContent).toContain(scheduleMessages.monthLabel(2026, 10));
    expect(overviewCell(today).innerHTML).toContain("rounded-full");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-pending");
    expect(overviewCell(new Date(2026, 10, 26)).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(new Date(2026, 10, 26)).innerHTML).not.toContain("bg-overview-pending");

    fireEvent.click(dayButton(today));
    expect(overviewCell(today).querySelector("[data-shift-dot]")).toBeNull();
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-pending");
    expect(overviewCell(today).innerHTML).not.toContain("bg-tile-blue");
    expect(overviewCell(today).innerHTML).not.toContain("clip-path");
    fireEvent.click(overviewCell(today));
    expect(dayButton(today).className).toContain("bg-tile-blue");

    selectShift("night");
    fireEvent.click(dayButton(new Date(2026, 10, 26)));
    expect(dayButton(today).className).not.toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).toContain("bg-tile-lilac");
    expect(overviewCell(today).querySelector("[data-shift-dot]")).toBeNull();
    expect(overviewCell(new Date(2026, 10, 26)).querySelector("[data-shift-dot]")).toBeNull();
    expect(overviewCell(new Date(2026, 10, 26)).innerHTML).not.toContain("bg-tile-lilac");

    fireEvent.click(dayButton(today));
    expect(overviewCell(today).querySelector("[data-shift-dot]")).toBeNull();
    expect(dayButton(today).className).toContain("bg-tile-lilac");

    selectShift("day");
    expect(dayButton(today).className).toContain("bg-tile-blue");
    expect(dayButton(new Date(2026, 10, 26)).className).not.toContain("bg-tile-lilac");
    expect(screen.queryByText(scheduleMessages.requestLine(today, "night"))).toBeNull();

    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();

    const both = overviewCell(today);
    expect(both.querySelector("[data-shift-dot]")).toBeNull();
    expect(both.innerHTML).not.toContain("bg-overview-open");
    expect(both.innerHTML).toContain("bg-overview-pending");
    expect(both.innerHTML).not.toContain("bg-tile-rose");
    expect(both.innerHTML).not.toContain("clip-path");
    expect(both.innerHTML).not.toContain("bg-[#");
    expect(dayButton(today).className).toContain("bg-tile-sage");
    expect(dayButton(today).className).not.toContain("bg-tile-rose");
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
    expect(screen.queryByText(scheduleMessages.requestLine(today, "night"))).toBeNull();

    const single = overviewCell(new Date(2026, 10, 26));
    expect(single.querySelector("[data-shift-dot]")).toBeNull();
    expect(single.innerHTML).not.toContain("bg-overview-open");
    expect(single.innerHTML).not.toContain("bg-tile-rose");
    expect(single.innerHTML).toContain("bg-overview-pending");

    selectShift("night");
    expect(screen.getByText(scheduleMessages.requestLine(today, "night"))).toBeTruthy();
    expect(screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "night"))).toBeTruthy();
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();
    expect(dayButton(today).className).toContain("bg-tile-rose");
    expect(dayButton(today).className).not.toContain("bg-tile-sage");
    expect(overviewCell(today).querySelector("[data-shift-dot]")).toBeNull();

    const nightToday = screen.getByText(scheduleMessages.requestLine(today, "night")).closest("li");
    fireEvent.click(within(nightToday as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }));
    await settle();
    expect(overviewCell(today).querySelector('[data-shift-dot="night"]')).toBeTruthy();
    expect(overviewCell(today).querySelector('[data-shift-dot="day"]')).toBeNull();
    expect(overviewCell(today).innerHTML).toContain("bg-approved-night");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(today).innerHTML).not.toContain("bg-approved-day");
    expect(overviewCell(today).innerHTML).toContain("bg-overview-pending");
    expect(overviewCell(today).innerHTML).not.toContain("clip-path");

    selectShift("day");
    const dayToday = screen.getByText(scheduleMessages.requestLine(today, "day")).closest("li");
    fireEvent.click(within(dayToday as HTMLElement).getByRole("button", { name: scheduleMessages.confirm }));
    await settle();
    expect(overviewCell(today).querySelector('[data-shift-dot="day"]')).toBeTruthy();
    expect(overviewCell(today).querySelector('[data-shift-dot="night"]')).toBeTruthy();
    expect(overviewCell(today).innerHTML).toContain("bg-approved-day");
    expect(overviewCell(today).innerHTML).toContain("bg-approved-night");
    expect(overviewCell(today).innerHTML).not.toContain("clip-path");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-pending");
    expect(overviewCell(today).innerHTML).not.toContain("bg-tile-rose");

    const stillRequested = overviewCell(new Date(2026, 10, 26));
    expect(stillRequested.querySelector("[data-shift-dot]")).toBeNull();
    expect(stillRequested.innerHTML).toContain("bg-overview-pending");
    expect(stillRequested.innerHTML).not.toContain("bg-overview-open");
    expect(stillRequested.innerHTML).not.toContain("bg-approved-night");
    expect(stillRequested.innerHTML).not.toContain("bg-tile-rose");

    fireEvent.click(modeButton(scheduleMessages.nextMonth));
    expect(overviewCell(new Date(2026, 11, 1)).querySelector("[data-shift-dot]")).toBeNull();
    expect(overviewCell(new Date(2026, 11, 1)).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(new Date(2026, 11, 1)).innerHTML).not.toContain("bg-overview-pending");
    expect(calendars()[1]?.querySelector(`[data-day="${dateKey(today)}"]`)).toBeNull();
    expect(calendars()[1]?.querySelector("button")).toBeNull();
  });

  it("запрос одной смены не забирает вторую смену той же даты из черновика", async () => {
    let calls = 0;
    const api = createMemoryApi();
    const create = api.create.bind(api);
    api.create = async (carId, days) => {
      calls += 1;
      expect(days).toHaveLength(1);
      expect(new Set(days.map((day) => day.shift)).size).toBe(1);
      if (calls > 1) {
        throw new Error("stop");
      }
      return create(carId, days);
    };

    await renderSchedule(api);
    fireEvent.click(dayButton(today));
    selectShift("night");
    fireEvent.click(dayButton(today));
    fireEvent.click(modeButton(scheduleMessages.createRequest));
    await settle();

    expect(calls).toBe(2);
    expect(overviewCell(today).innerHTML).not.toContain("clip-path");
    expect(dayButton(today).className).toContain("bg-tile-lilac");
    expect(screen.queryByText(scheduleMessages.requestLine(today, "night"))).toBeNull();

    selectShift("day");
    expect(dayButton(today).className).toContain("bg-tile-sage");
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
    expect(screen.queryByText(scheduleMessages.requestLine(today, "night"))).toBeNull();
  });

  it("маленький календарь подписывает месяц, который показывает", async () => {
    const original = globalThis.ResizeObserver;
    class WideObserver {
      constructor(private readonly callback: ResizeObserverCallback) {}

      observe() {
        this.callback(
          [{ contentRect: { width: 1200 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }

      unobserve() {}

      disconnect() {}
    }
    globalThis.ResizeObserver = WideObserver as unknown as typeof ResizeObserver;

    try {
      await renderSchedule();
      const overview = calendars()[1];
      expect(calendars()[0]?.textContent).toContain(scheduleMessages.monthLabel(2026, 10));
      expect(calendars()[0]?.textContent).toContain(scheduleMessages.monthLabel(2026, 11));
      expect(overview?.textContent).toContain(scheduleMessages.monthLabel(2026, 10));
      expect(overview?.textContent).not.toContain(scheduleMessages.monthLabel(2026, 11));
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it("фильтр по людям оставляет на календаре смены выбранного человека", async () => {
    const borisDay = new Date(2026, 10, 26);
    await renderSchedule(
      createMemoryApi([
        {
          id: "anna",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "approved",
          createdBy: { id: "anna", name: creatorName },
          approvedBy: { id: "approver", name: approverName },
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
        {
          id: "boris",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "requested",
          createdBy: { id: "boris", name: approverName },
          approvedBy: null,
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-26", shift: "day" }],
        },
      ]),
    );

    const people = screen.getByRole("combobox", { name: scheduleMessages.people });
    expect(dayButton(today).className).toContain("bg-approved-day");
    expect(dayButton(borisDay).className).toContain("bg-tile-sage");
    expect(overviewCell(borisDay).innerHTML).toContain("bg-overview-pending");

    fireEvent.change(people, { target: { value: approverName } });
    expect(dayButton(today).className).not.toContain("bg-approved-day");
    expect(dayButton(borisDay).className).toContain("bg-tile-sage");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-open");
    expect(overviewCell(today).innerHTML).not.toContain("bg-overview-pending");
    expect(overviewCell(borisDay).innerHTML).toContain("bg-overview-pending");

    fireEvent.change(people, { target: { value: "" } });
    expect(dayButton(today).className).toContain("bg-approved-day");
    expect(overviewCell(borisDay).innerHTML).toContain("bg-overview-pending");
  });

  it("делит запросы на неутверждённые и утверждённые", async () => {
    const rejectedDay = new Date(2026, 10, 27);
    await renderSchedule(
      createMemoryApi([
        {
          id: "pending",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "requested",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: null,
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
        {
          id: "done",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "approved",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: { id: "approver", name: approverName },
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-26", shift: "day" }],
        },
        {
          id: "no",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "rejected",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: null,
          rejectedBy: { id: "approver", name: approverName },
          hasReport: false,
          days: [{ date: "2026-11-27", shift: "day" }],
        },
      ]),
    );

    expect(screen.getByRole("tab", { name: scheduleMessages.pendingTab }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
    expect(screen.getByText(scheduleMessages.requestLine(rejectedDay, "day"))).toBeTruthy();
    expect(screen.queryByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "day"))).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    expect(screen.queryByText(scheduleMessages.requestLine(today, "day"))).toBeNull();
    expect(screen.queryByText(scheduleMessages.requestLine(rejectedDay, "day"))).toBeNull();
    expect(screen.getByText(scheduleMessages.requestLine(new Date(2026, 10, 26), "day"))).toBeTruthy();
  });

  it("удаление открывает алерт, отмена заявку не трогает", async () => {
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "requested",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: null,
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
    );

    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.remove }));
    const dialog = screen.getByRole("alertdialog", { name: scheduleMessages.deleteConfirm });
    fireEvent.click(within(dialog).getByRole("button", { name: scheduleMessages.cancel }));
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText(scheduleMessages.requestLine(today, "day"))).toBeTruthy();
  });

  it("автор меняет дни заявки после подтверждения и черновик новой заявки остаётся", async () => {
    const nextDay = new Date(2026, 10, 26);
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "approved",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: { id: "approver", name: approverName },
          rejectedBy: null,
          hasReport: false,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
      false,
    );

    fireEvent.click(dayButton(nextDay));
    expect(dayButton(nextDay).className).toContain("bg-tile-blue");

    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.edit }));
    expect(dayButton(today).className).toContain("bg-tile-blue");
    fireEvent.click(dayButton(today));
    fireEvent.click(dayButton(nextDay));
    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.save }));
    const saveDialog = screen.getByRole("alertdialog", { name: scheduleMessages.saveConfirm });
    fireEvent.click(within(saveDialog).getByRole("button", { name: scheduleMessages.cancel }));
    expect(screen.getByRole("button", { name: scheduleMessages.save })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.save }));
    fireEvent.click(
      within(screen.getByRole("alertdialog", { name: scheduleMessages.saveConfirm })).getByRole("button", {
        name: scheduleMessages.confirm,
      }),
    );
    await settle();
    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.pendingTab }));
    expect(screen.getByText(scheduleMessages.requestLine(nextDay, "day"))).toBeTruthy();
    expect(dayButton(nextDay).className).toContain("bg-tile-sage");
    expect((screen.getByRole("button", { name: scheduleMessages.createRequest }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("чужой работник не видит изменение, при отчёте подтвердить нельзя", async () => {
    await renderSchedule(
      createMemoryApi([
        {
          id: "saved",
          taxiParkId: "default",
          carId: defaultCarId,
          status: "approved",
          createdBy: { id: "creator", name: creatorName },
          approvedBy: { id: "approver", name: approverName },
          rejectedBy: null,
          hasReport: true,
          days: [{ date: "2026-11-25", shift: "day" }],
        },
      ]),
      false,
      createMemoryCars(),
      defaultCarId,
      "other",
    );

    fireEvent.click(screen.getByRole("tab", { name: scheduleMessages.approvedTab }));
    expect(screen.queryByRole("button", { name: scheduleMessages.edit })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: scheduleMessages.remove }));
    const blocked = screen.getByRole("alertdialog", { name: scheduleMessages.deleteConfirm });
    expect(within(blocked).getByText(scheduleMessages.reportBlocksChange)).toBeTruthy();
    expect((within(blocked).getByRole("button", { name: scheduleMessages.confirm }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    fireEvent.click(within(blocked).getByRole("button", { name: scheduleMessages.cancel }));
    expect(screen.getByRole("button", { name: scheduleMessages.reject })).toBeTruthy();
  });
});
