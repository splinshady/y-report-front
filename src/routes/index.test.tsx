import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appShellClassName } from "../components/app-shell";
import { pageGutterClassName } from "../components/page-layout";
import { carsMessages } from "../features/cars/messages";
import { scheduleMessages } from "../features/schedule/messages";
import { shiftReportMessages } from "../features/shift-report/messages";
import { accountMessages } from "../messages/account";
import { navigationMessages } from "../messages/navigation";
import { reportsMessages } from "../messages/reports";
import { teamMessages } from "../features/team/messages";
import { settingsMessages } from "../messages/settings";
import { signInMessages } from "../messages/sign-in";
import { signUpMessages } from "../messages/sign-up";
import { themeMessages } from "../messages/theme";
import { routeTree } from "./index";
import { paths } from "./paths";

const { signInSocial, sessionState, clientOptions, taxiParkState, carsState, reportsState } = vi.hoisted(() => {
  const membership: {
    current: { taxiParkId: string; name: string; role: "owner" | "worker" } | null;
  } = { current: null };

  return {
    signInSocial: vi.fn(),
    sessionState: {
      current: null as {
        user: { id: string; name: string; email: string; image?: string | null };
      } | null,
    },
    clientOptions: {
      current: null as { baseURL?: string } | null,
    },
    taxiParkState: {
      membership,
      createTaxiPark: vi.fn(async (name: string) => {
        const created = { taxiParkId: "park-1", name, role: "owner" as const };
        membership.current = created;
        return created;
      }),
    },
    carsState: {
      current: [] as { id: string; plate: string; hasPhoto: boolean }[],
    },
    reportsState: {
      current: [] as {
        id: string;
        carId: string;
        date: string;
        shift: "day" | "night";
        mileageStart: number;
        mileageEnd: number;
        cashless: number;
        cash: number;
        discount: number;
        tip: number;
        wash: number;
        lineTime: number;
        cashStart: number;
        cashEnd: number;
        fuel: number;
        cashTips: number | null;
        shiftTotal: number;
        canEdit: boolean;
        canEditCashTips: boolean;
        driver: { name: string; image: string | null };
      }[],
    },
  };
});

vi.mock("../features/shift-report/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/shift-report/api")>();
  return {
    ...actual,
    shiftReportApi: {
      list: async (carId: string) => reportsState.current.filter((report) => report.carId === carId),
      readById: async (reportId: string) =>
        reportsState.current.find((report) => report.id === reportId) ?? null,
      read: async () => null,
      create: async (input: {
        carId: string;
        date: string;
        shift: "day" | "night";
        mileageStart: number;
        mileageEnd: number;
        cashless: number;
        cash: number;
        discount: number;
        tip: number;
        wash: number;
        lineTime: number;
        cashStart: number;
        cashEnd: number;
        fuel: number;
        cashTips: number | null;
        shiftTotal: number;
      }) => {
        const report = {
          id: "report-created",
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
          driver: {
            name: sessionState.current?.user.name ?? "",
            image: sessionState.current?.user.image ?? null,
          },
        };
        reportsState.current = [...reportsState.current, report];
        return report;
      },
      update: async (reportId: string, input: { shiftTotal: number }) => {
        const current = reportsState.current.find((report) => report.id === reportId);
        if (!current) {
          throw new Error("missing");
        }
        const updated = { ...current, ...input, canEdit: true, canEditCashTips: current.canEditCashTips };
        reportsState.current = reportsState.current.map((report) => (report.id === reportId ? updated : report));
        return updated;
      },
      remove: async (reportId: string) => {
        reportsState.current = reportsState.current.filter((report) => report.id !== reportId);
      },
      readPhoto: async () => new Blob([Uint8Array.from([1])], { type: "image/png" }),
    },
  };
});

vi.mock("../features/cars/api", () => ({
  carsApi: {
    list: async () => carsState.current.map((car) => ({ ...car })),
    create: async () => {
      throw new Error("create");
    },
    update: async () => {
      throw new Error("update");
    },
    remove: async () => {
      throw new Error("remove");
    },
    readPhoto: async () => null,
  },
}));

vi.mock("../lib/taxi-park", () => ({
  loadTaxiParkMembership: async () => taxiParkState.membership.current,
  createTaxiPark: (name: string) =>
    (taxiParkState.createTaxiPark as (parkName: string) => Promise<unknown>)(name),
}));

vi.mock("../features/team/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../features/team/api")>();
  return {
    ...actual,
    teamApi: {
      list: async () => ({ current: [], former: [], requested: [] }),
      add: async () => {
        throw new Error("missing");
      },
      exclude: async () => {
        throw new Error("missing");
      },
      returnDriver: async () => {
        throw new Error("conflict");
      },
      readJoinRequest: async () => null,
      confirmJoinRequest: async () => {
        throw new Error("missing");
      },
    },
  };
});

vi.mock("better-auth/react", () => ({
  createAuthClient: (options?: { baseURL?: string }) => {
    clientOptions.current = options ?? null;
    return {
      signIn: {
        social: signInSocial,
      },
      getSession: async () => ({
        data: sessionState.current,
        error: null,
      }),
      useSession: () => ({
        data: sessionState.current,
        isPending: false,
        isRefetching: false,
        error: null,
        refetch: async () => undefined,
      }),
    };
  },
}));

const yandexSignIn = {
  provider: "yandex",
  callbackURL: `${window.location.origin}${paths.account}`,
};

const sessionUser = {
  user: {
    id: "user-maria",
    name: "Мария Соколова",
    email: "maria@example.com",
  },
};

const ownerMembership = {
  taxiParkId: "park-1",
  name: "Северный",
  role: "owner" as const,
};

const workerMembership = {
  taxiParkId: "park-1",
  name: "Северный",
  role: "worker" as const,
};

const tabLabels = [
  navigationMessages.schedule,
  navigationMessages.reports,
  navigationMessages.settings,
  navigationMessages.account,
] as const;

const guardedPaths = [paths.home, paths.schedule, paths.reports, paths.settings, paths.account] as const;

async function renderPath(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({
      initialEntries: [path],
    }),
  });

  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

function expectNoNavigation() {
  for (const label of tabLabels) {
    expect(screen.queryByRole("link", { name: label })).toBeNull();
  }
}

async function expectNavigation(
  currentLabel: (typeof tabLabels)[number],
  labels: readonly string[] = tabLabels,
) {
  const links = [];

  for (const label of labels) {
    links.push(await screen.findByRole("link", { name: label }));
  }

  const currentLinks = links.filter((link) => link.getAttribute("aria-current") === "page");
  expect(currentLinks).toHaveLength(1);
  expect(currentLinks[0]?.textContent).toBe(currentLabel);
  expect(currentLinks[0]?.className).toContain("text-foreground");
  expect(currentLinks[0]?.className).toContain("font-medium");

  for (const link of links) {
    expect(link.className).toContain("min-h-touch");
    expect(link.className).toContain("flex-1");
    expect(link.className).toContain("min-w-0");
    expect(link.className).toContain("sm:flex-none");
    if (link === currentLinks[0]) {
      continue;
    }
    expect(link.className).toContain("text-muted-foreground");
    expect(link.className).not.toContain("font-medium");
    expect(link.className).not.toBe(currentLinks[0]?.className);
  }

  const navigation = screen.getByRole("navigation", { name: navigationMessages.menu });
  expect(navigation.className).toContain("flex-nowrap");
  expect(navigation.className).toContain("bg-background");
  expect(navigation.className).toContain("font-sans");
  expect(navigation.className).toContain("text-xs");
  expect(navigation.className).toContain(pageGutterClassName);
  expect(navigation.className).toContain("pb-[env(safe-area-inset-bottom)]");
  expect(navigation.className).toContain("sm:pt-[env(safe-area-inset-top)]");
  expect(navigation.parentElement?.className).toContain("order-last");
  expect(navigation.parentElement?.className).toContain("sm:order-first");
  expect(navigation.parentElement?.parentElement?.className).toContain("pt-[env(safe-area-inset-top)]");
  expect(navigation.parentElement?.parentElement?.className).toContain(
    "sm:pb-[env(safe-area-inset-bottom)]",
  );
  expect(screen.queryByRole("link", { name: accountMessages.avatar(sessionUser.user.name) })).toBeNull();
}

describe("index route", () => {
  afterEach(() => {
    cleanup();
    signInSocial.mockClear();
    sessionState.current = null;
    taxiParkState.membership.current = null;
    taxiParkState.createTaxiPark.mockClear();
    carsState.current = [];
    reportsState.current = [];
  });

  it("при сессии / с парком ведёт на расписание", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    const router = await renderPath(paths.home);

    expect(router.state.location.pathname).toBe(paths.schedule);
    const heading = await screen.findByRole("heading", { name: scheduleMessages.title });
    const schedulePage = heading.closest(".max-w-screen-xl");
    expect(schedulePage?.className).toContain(pageGutterClassName);
    expect(heading.closest("[data-slot=scroll-area]")?.contains(schedulePage)).toBe(true);
    await expectNavigation(navigationMessages.schedule);
  });

  it("при сессии / без парка ведёт на настройки", async () => {
    sessionState.current = sessionUser;

    const router = await renderPath(paths.home);

    expect(router.state.location.pathname).toBe(paths.settings);
    expect(await screen.findByRole("heading", { name: settingsMessages.title })).toBeTruthy();
    await expectNavigation(navigationMessages.settings);
  });

  it("на четырёх экранах четыре вкладки, текущая одна и отличается", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    const screens = [
      { path: paths.schedule, current: navigationMessages.schedule },
      { path: paths.reports, current: navigationMessages.reports },
      { path: paths.settings, current: navigationMessages.settings },
      { path: paths.account, current: navigationMessages.account },
    ] as const;

    for (const screenCase of screens) {
      await renderPath(screenCase.path);
      await expectNavigation(screenCase.current);
      cleanup();
    }
  });

  it("на вложенных путях текущая вкладка одна", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;
    carsState.current = [{ id: "car-1", plate: "А001АА77", hasPhoto: false }];

    const nested = [
      { path: paths.carSchedule.replace("$carId", "car-1"), current: navigationMessages.schedule },
      { path: paths.carReports.replace("$carId", "car-1"), current: navigationMessages.reports },
      { path: paths.carSettings.replace("$carId", "car-1"), current: navigationMessages.settings },
      { path: paths.drivers, current: navigationMessages.settings },
    ] as const;

    for (const screenCase of nested) {
      await renderPath(screenCase.path);
      await expectNavigation(screenCase.current);
      cleanup();
    }
  });

  it("переключатель темы только в аккаунте", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    await renderPath(paths.schedule);
    expect(screen.queryByRole("group", { name: themeMessages.title })).toBeNull();

    cleanup();
    await renderPath(paths.settings);
    expect(screen.queryByRole("group", { name: themeMessages.title })).toBeNull();

    cleanup();
    await renderPath(paths.account);
    expect(screen.getAllByRole("group", { name: themeMessages.title })).toHaveLength(1);
  });

  it("у отчётов и настроек есть свой заголовок", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    await renderPath(paths.reports);
    expect(
      await screen.findByRole("heading", { name: reportsMessages.title }),
    ).toBeTruthy();

    cleanup();

    await renderPath(paths.settings);
    expect(
      await screen.findByRole("heading", { name: settingsMessages.title }),
    ).toBeTruthy();
  });

  it("без сессии четыре экрана ведут на вход", async () => {
    for (const path of guardedPaths) {
      const router = await renderPath(path);
      expect(router.state.location.pathname).toBe(paths.signIn);
      expect(await screen.findByRole("button", { name: signInMessages.submit })).toBeTruthy();
      expectNoNavigation();
      cleanup();
    }
  });

  it("с сессией вход и регистрация ведут на аккаунт", async () => {
    sessionState.current = sessionUser;

    const signIn = await renderPath(paths.signIn);
    expect(signIn.state.location.pathname).toBe(paths.account);
    expect(await screen.findByText("Мария Соколова")).toBeTruthy();

    cleanup();

    const signUp = await renderPath(paths.signUp);
    expect(signUp.state.location.pathname).toBe(paths.account);
    expect(await screen.findByText("maria@example.com")).toBeTruthy();
  });

  it("на входе кнопка вызывает вход yandex, ссылка «Создать ID» ведёт на регистрацию, меню нет", async () => {
    await renderPath(paths.signIn);

    const signInButton = await screen.findByRole("button", { name: signInMessages.submit });
    const signInMain = signInButton.closest("main");
    expect(signInMain?.className).toContain(pageGutterClassName);
    expect(signInMain?.parentElement?.className).toBe(appShellClassName);
    expect(signInButton.className).toContain("bg-primary");
    expectNoNavigation();

    const createId = await screen.findByRole("link", { name: signInMessages.createId });
    expect(createId.getAttribute("href")).toBe(paths.signUp);

    fireEvent.click(signInButton);

    expect(clientOptions.current?.baseURL).toBe(window.location.origin);
    expect(signInSocial).toHaveBeenCalledTimes(1);
    expect(signInSocial).toHaveBeenCalledWith(yandexSignIn);
  });

  it("на регистрации нет меню, полей email и пароля, действие вызывает тот же вход", async () => {
    await renderPath(paths.signUp);

    expect(await screen.findByRole("heading", { name: signUpMessages.title })).toBeTruthy();
    expectNoNavigation();
    expect(document.querySelector('input[type="email"]')).toBeNull();
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(document.querySelector('input[name="email"]')).toBeNull();
    expect(document.querySelector('input[name="password"]')).toBeNull();
    expect(screen.queryByLabelText(/email/i)).toBeNull();
    expect(screen.queryByLabelText(/парол/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: signUpMessages.submit }));

    expect(signInSocial).toHaveBeenCalledTimes(1);
    expect(signInSocial).toHaveBeenCalledWith(yandexSignIn);
  });

  it("на аккаунте показывает имя и почту из переданной сессии", async () => {
    sessionState.current = sessionUser;

    await renderPath(paths.account);

    expect(await screen.findByText("Мария Соколова")).toBeTruthy();
    expect(screen.getByText("maria@example.com")).toBeTruthy();
    expect(screen.getByText(accountMessages.userId)).toBeTruthy();
    expect(screen.getByText(sessionUser.user.id)).toBeTruthy();
    const card = screen.getByRole("heading", { name: accountMessages.title }).closest("section");
    expect(card).toBeTruthy();
    expect(
      within(card as HTMLElement).getByLabelText(accountMessages.avatar(sessionUser.user.name))
        .textContent,
    ).toBe("МС");
  });

  it("прямой путь расписания показывает заголовок и вкладку расписания", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    await renderPath(paths.schedule);

    expect(await screen.findByRole("heading", { name: scheduleMessages.title })).toBeTruthy();

    const navigation = screen.getByRole("navigation", { name: navigationMessages.menu });
    const tabLinks = tabLabels.map((label) => within(navigation).getByRole("link", { name: label }));
    expect(tabLinks).toHaveLength(tabLabels.length);
    const scheduleTab = within(navigation).getByRole("link", { name: navigationMessages.schedule });
    expect(scheduleTab.getAttribute("href")).toBe(paths.schedule);
    expect(scheduleTab.getAttribute("aria-current")).toBe("page");
  });

  it("без сессии расписание ведёт на вход", async () => {
    const router = await renderPath(paths.schedule);

    expect(router.state.location.pathname).toBe(paths.signIn);
    expect(await screen.findByRole("button", { name: signInMessages.submit })).toBeTruthy();
    expectNoNavigation();
  });

  it("на аккаунте показывает фото из сессии", async () => {
    const image = "https://avatars.yandex.net/get-yapic/example/islands-200";
    sessionState.current = { user: { ...sessionUser.user, image } };

    await renderPath(paths.account);

    const avatar = await screen.findByRole("img", {
      name: accountMessages.avatar(sessionUser.user.name),
    });
    expect(avatar.getAttribute("src")).toBe(image);
  });

  it("без таксопарка четыре вкладки остаются, расписание и отчёты объясняют что нужен парк", async () => {
    sessionState.current = sessionUser;
    carsState.current = [{ id: "car-1", plate: "А001АА77", hasPhoto: false }];

    await renderPath(paths.settings);
    await expectNavigation(navigationMessages.settings);
    cleanup();

    const schedule = await renderPath(paths.schedule);
    expect(schedule.state.location.pathname).toBe(paths.schedule);
    expect(await screen.findByRole("heading", { name: scheduleMessages.title })).toBeTruthy();
    expect(screen.getByText(scheduleMessages.needsPark)).toBeTruthy();
    const scheduleSettings = screen.getByRole("link", { name: scheduleMessages.toSettings });
    expect(scheduleSettings.getAttribute("href")).toBe(paths.settings);
    expect(scheduleSettings.className).toContain("min-h-touch");
    expect(screen.queryByRole("button", { name: "А001АА77" })).toBeNull();
    expect(document.querySelector("[data-slot=calendar]")).toBeNull();
    await expectNavigation(navigationMessages.schedule);
    cleanup();

    const reports = await renderPath(paths.reports);
    expect(reports.state.location.pathname).toBe(paths.reports);
    expect(await screen.findByRole("heading", { name: reportsMessages.title })).toBeTruthy();
    expect(screen.getByText(reportsMessages.needsPark)).toBeTruthy();
    const reportsSettings = screen.getByRole("link", { name: reportsMessages.toSettings });
    expect(reportsSettings.getAttribute("href")).toBe(paths.settings);
    expect(reportsSettings.className).toContain("min-h-touch");
    expect(screen.queryByRole("button", { name: "А001АА77" })).toBeNull();
    await expectNavigation(navigationMessages.reports);
    cleanup();

    const carSchedule = await renderPath(paths.carSchedule.replace("$carId", "car-1"));
    expect(carSchedule.state.location.pathname).toBe(paths.settings);
    expect(document.querySelector("[data-slot=calendar]")).toBeNull();
    cleanup();

    const shiftReport = await renderPath(paths.carReports.replace("$carId", "car-1"));
    expect(shiftReport.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("link", { name: shiftReportMessages.create })).toBeNull();
    cleanup();

    const carSettings = await renderPath(paths.carSettings.replace("$carId", "car-1"));
    expect(carSettings.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    cleanup();

    const createReport = await renderPath(paths.shiftReportCreate.replace("$carId", "car-1"));
    expect(createReport.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("button", { name: shiftReportMessages.create })).toBeNull();
  });

  it("пустые настройки создают таксопарк и показывают разделы владельца", async () => {
    sessionState.current = sessionUser;

    const router = await renderPath(paths.settings);
    const name = await screen.findByRole("textbox", { name: settingsMessages.parkName });
    const create = screen.getByRole("button", { name: settingsMessages.createPark });
    expect(name.className).toContain("min-h-touch");
    expect(create.className).toContain("min-h-touch");
    expect(screen.queryByRole("link", { name: settingsMessages.drivers })).toBeNull();

    fireEvent.change(name, { target: { value: "   " } });
    fireEvent.click(create);
    expect(taxiParkState.createTaxiPark).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: settingsMessages.createPark })).toBeTruthy();

    fireEvent.change(name, { target: { value: "  Северный  " } });
    fireEvent.click(create);
    expect(await screen.findByText("Северный")).toBeTruthy();
    await router.load();

    expect(taxiParkState.createTaxiPark).toHaveBeenCalledWith("Северный");
    expect(screen.queryByRole("button", { name: settingsMessages.createPark })).toBeNull();
    expect(screen.queryByRole("textbox", { name: settingsMessages.parkName })).toBeNull();
    const drivers = screen.getByRole("link", { name: settingsMessages.drivers });
    expect(drivers.getAttribute("href")).toBe(paths.drivers);
    expect(drivers.className).toContain("min-h-touch");
    expect(screen.queryByRole("group", { name: themeMessages.title })).toBeNull();
    await expectNavigation(navigationMessages.settings);
    expect(router.state.location.pathname).toBe(paths.settings);
  });

  it("у владельца есть название, водители и машины, второго таксопарка нет", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    await renderPath(paths.settings);

    expect(await screen.findByText(ownerMembership.name)).toBeTruthy();
    expect(screen.getByRole("link", { name: settingsMessages.drivers }).getAttribute("href")).toBe(paths.drivers);
    expect(screen.getByRole("button", { name: carsMessages.addCar })).toBeTruthy();
    expect(screen.queryByRole("group", { name: themeMessages.title })).toBeNull();
    expect(screen.queryByRole("button", { name: settingsMessages.createPark })).toBeNull();
    expect(screen.queryByRole("textbox", { name: settingsMessages.parkName })).toBeNull();
  });

  it("клик по машине в настройках открывает её страницу", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;
    carsState.current = [{ id: "car-1", plate: "А001АА77", hasPhoto: false }];

    const router = await renderPath(paths.settings);
    fireEvent.click(await screen.findByRole("link", { name: "А001АА77" }));
    await router.load();

    expect(router.state.location.pathname).toBe(paths.carSettings.replace("$carId", "car-1"));
    expect(await screen.findByRole("heading", { name: "А001АА77" })).toBeTruthy();
    expect(screen.getByRole("link", { name: carsMessages.backToSettings })).toBeTruthy();
    expect(screen.getByRole("button", { name: carsMessages.save })).toBeTruthy();
    expect(screen.getByRole("button", { name: carsMessages.deleteCar })).toBeTruthy();
    expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();
    expect(screen.queryByRole("link", { name: settingsMessages.drivers })).toBeNull();
  });

  it("работник не открывает страницу машины", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = workerMembership;
    carsState.current = [{ id: "car-1", plate: "А001АА77", hasPhoto: false }];

    const router = await renderPath(paths.carSettings.replace("$carId", "car-1"));
    expect(router.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();
  });

  it("работник видит разделы парка и не видит формы настроек", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = workerMembership;

    const home = await renderPath(paths.home);
    expect(home.state.location.pathname).toBe(paths.schedule);
    expect(await screen.findByRole("heading", { name: scheduleMessages.title })).toBeTruthy();
    await expectNavigation(navigationMessages.schedule);
    cleanup();

    const schedule = await renderPath(paths.schedule);
    expect(schedule.state.location.pathname).toBe(paths.schedule);
    expect(await screen.findByRole("heading", { name: scheduleMessages.title })).toBeTruthy();
    cleanup();

    const reports = await renderPath(paths.reports);
    expect(reports.state.location.pathname).toBe(paths.reports);
    expect(await screen.findByRole("heading", { name: reportsMessages.title })).toBeTruthy();
    cleanup();

    await renderPath(paths.settings);
    expect(await screen.findByRole("heading", { name: settingsMessages.title })).toBeTruthy();
    expect(screen.queryByRole("button", { name: settingsMessages.createPark })).toBeNull();
    expect(screen.queryByRole("link", { name: settingsMessages.drivers })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("владелец открывает водителей, а работник возвращается в настройки", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;

    const ownerRouter = await renderPath(paths.drivers);
    expect(ownerRouter.state.location.pathname).toBe(paths.drivers);
    expect(await screen.findByRole("heading", { name: teamMessages.title })).toBeTruthy();
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    cleanup();

    taxiParkState.membership.current = workerMembership;
    const workerRouter = await renderPath(paths.drivers);
    expect(workerRouter.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("heading", { name: teamMessages.title })).toBeNull();
    expect(screen.queryByRole("link", { name: settingsMessages.drivers })).toBeNull();
    cleanup();

    taxiParkState.membership.current = null;
    const withoutPark = await renderPath(paths.drivers);
    expect(withoutPark.state.location.pathname).toBe(paths.settings);
    expect(screen.queryByRole("heading", { name: teamMessages.title })).toBeNull();
  });

  it("клик по машине открывает список отчётов, создание и просмотр идут на свои страницы", async () => {
    sessionState.current = sessionUser;
    carsState.current = [
      { id: "car-1", plate: "А001АА77", hasPhoto: false },
      { id: "car-2", plate: "В002ВВ77", hasPhoto: false },
    ];
    reportsState.current = [
      {
        id: "report-1",
        carId: "car-2",
        date: "2026-11-25",
        shift: "day",
        mileageStart: 1,
        mileageEnd: 2,
        cashless: 3,
        cash: 4,
        discount: 5,
        tip: 6,
        wash: 7,
        lineTime: 8,
        cashStart: 9,
        cashEnd: 10,
        fuel: 0,
        cashTips: null,
        shiftTotal: 11,
        canEdit: true,
        canEditCashTips: true,
        driver: { name: "Мария Соколова", image: null },
      },
    ];

    for (const membership of [ownerMembership, workerMembership]) {
      taxiParkState.membership.current = membership;
      const reports = await renderPath(paths.reports);
      expect(await screen.findByRole("heading", { name: reportsMessages.title })).toBeTruthy();
      expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();

      fireEvent.click(await screen.findByRole("button", { name: "В002ВВ77" }));
      await reports.load();

      expect(reports.state.location.pathname).toBe(paths.carReports.replace("$carId", "car-2"));
      const reportHeading = await screen.findByRole("heading", {
        name: shiftReportMessages.titleForCar("В002ВВ77"),
      });
      const reportPage = reportHeading.closest(".overflow-hidden");
      expect(reportPage?.className).toContain("overflow-hidden");
      expect(reportPage?.className).not.toContain("overflow-y-auto");
      expect(screen.queryByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` })).toBeNull();
      expect(document.querySelector('input[type="file"]')).toBeNull();
      expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
      expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();

      fireEvent.click(screen.getByRole("link", { name: shiftReportMessages.create }));
      await reports.load();
      expect(reports.state.location.pathname).toBe(paths.shiftReportCreate.replace("$carId", "car-2"));
      const createSwitch = screen.getByRole("switch", { name: `${shiftReportMessages.day} / ${shiftReportMessages.night}` });
      expect(createSwitch.closest("[data-slot=scroll-area]")).toBeTruthy();
      expect(screen.getByRole("button", { name: shiftReportMessages.create })).toBeTruthy();

      fireEvent.click(screen.getByRole("link", { name: navigationMessages.reports }));
      await reports.load();
      fireEvent.click(await screen.findByRole("button", { name: "В002ВВ77" }));
      await reports.load();
      expect(await screen.findByText("Мария Соколова")).toBeTruthy();
      expect(screen.getByText(shiftReportMessages.day)).toBeTruthy();
      expect(screen.getByLabelText(shiftReportMessages.wash)).toBeTruthy();
      expect(screen.getAllByText(shiftReportMessages.moneyAmount(11)).length).toBeGreaterThan(0);
      expect(screen.getAllByText(shiftReportMessages.currency).length).toBeGreaterThan(0);
      expect(screen.queryByRole("link", { name: shiftReportMessages.open })).toBeNull();
      fireEvent.click(
        await screen.findByRole("link", {
          name: shiftReportMessages.openAria(new Date(2026, 10, 25), "day"),
        }),
      );
      await reports.load();

      expect(reports.state.location.pathname).toBe(
        paths.shiftReportView.replace("$carId", "car-2").replace("$reportId", "report-1"),
      );
      expect(await screen.findByText("11")).toBeTruthy();
      expect(screen.queryByRole("button", { name: shiftReportMessages.create })).toBeNull();
      expect(document.querySelector('input[type="file"]')).toBeNull();
      cleanup();
    }
  }, 20000);

  it("после создания отчёта открывается его страница", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;
    carsState.current = [{ id: "car-2", plate: "В002ВВ77", hasPhoto: false }];

    const reports = await renderPath(paths.shiftReportCreate.replace("$carId", "car-2"));
    expect(await screen.findByRole("heading", { name: shiftReportMessages.createForCar("В002ВВ77") })).toBeTruthy();

    for (const field of screen.getAllByRole("textbox")) {
      if (field.hasAttribute("readonly")) {
        continue;
      }
      fireEvent.change(field, { target: { value: "0" } });
    }
    fireEvent.change(screen.getByRole("textbox", { name: shiftReportMessages.cashless }), {
      target: { value: "23.45" },
    });
    for (let index = 0; index < 4; index += 1) {
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(input, {
        target: { files: [new File(["img"], `photo-${index}.png`, { type: "image/png" })] },
      });
    }

    fireEvent.click(screen.getByRole("button", { name: shiftReportMessages.create }));
    await reports.load();

    expect(reports.state.location.pathname).toBe(
      paths.shiftReportView.replace("$carId", "car-2").replace("$reportId", "report-created"),
    );
    const totalLabel = await screen.findByText(shiftReportMessages.shiftTotal);
    expect(totalLabel.closest("div")?.parentElement?.textContent).toContain("23,45");
    fireEvent.click(screen.getByRole("link", { name: shiftReportMessages.back }));
    await reports.load();
    expect(reports.state.location.pathname).toBe(paths.carReports.replace("$carId", "car-2"));
    expect(screen.queryByRole("button", { name: shiftReportMessages.create })).toBeNull();
  });

  it("клик по машине открывает её страницу расписания", async () => {
    sessionState.current = sessionUser;
    taxiParkState.membership.current = ownerMembership;
    carsState.current = [{ id: "car-1", plate: "А001АА77", hasPhoto: false }];

    const router = await renderPath(paths.schedule);
    expect(await screen.findByRole("heading", { name: scheduleMessages.title })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: scheduleMessages.title })).toHaveLength(1);
    expect(document.querySelector("[data-slot=calendar]")).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.addCar })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "А001АА77" }));
    await router.load();

    expect(router.state.location.pathname).toBe(paths.carSchedule.replace("$carId", "car-1"));
    expect(document.querySelector("[data-slot=calendar]")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: scheduleMessages.titleForCar("А001АА77") })).toBeTruthy();
    expect(screen.queryByRole("button", { name: scheduleMessages.titleForCar("А001АА77") })).toBeNull();
    expect(screen.queryByRole("button", { name: /^А001АА77$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.save })).toBeNull();
    expect(screen.queryByRole("button", { name: carsMessages.deleteCar })).toBeNull();
  });
});
