import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { paths } from "../../routes/paths";
import { type Driver, type DriverLists, type TeamApi } from "./api";
import { DriversPage } from "./drivers-page";
import { teamMessages } from "./messages";

afterEach(() => {
  cleanup();
});

function person(
  driver: Pick<Driver, "userId" | "name" | "phone" | "email"> &
    Partial<Pick<Driver, "firstName" | "lastName" | "image">>,
): Driver {
  return {
    firstName: driver.name,
    lastName: null,
    image: null,
    ...driver,
  };
}

const maria = person({
  userId: "user-maria",
  name: "Мария Соколова",
  phone: null,
  email: "maria@example.com",
});

const ilya = person({
  userId: "user-ilya",
  name: "Илья Орлов",
  firstName: "Илья",
  lastName: "Орлов",
  phone: "+7 (999) 123-45-67",
  email: "ilya@example.com",
  image: "https://example.com/ilya.jpg",
});

function createApi(initial: DriverLists, addError?: (query: string) => Error | null) {
  let lists: DriverLists = {
    current: initial.current.map((driver) => ({ ...driver })),
    former: initial.former.map((driver) => ({ ...driver })),
    requested: initial.requested.map((driver) => ({ ...driver })),
  };
  const calls = { add: 0 };

  const api: TeamApi = {
    list: async () => ({
      current: lists.current.map((driver) => ({ ...driver })),
      former: lists.former.map((driver) => ({ ...driver })),
      requested: lists.requested.map((driver) => ({ ...driver })),
    }),
    add: async (query) => {
      calls.add += 1;
      const error = addError?.(query);
      if (error) {
        throw error;
      }
      return maria;
    },
    exclude: async (userId) => {
      const driver = lists.current.find((item) => item.userId === userId);
      if (!driver) {
        throw new Error("missing");
      }
      lists = {
        current: lists.current.filter((item) => item.userId !== userId),
        former: [...lists.former, driver],
        requested: lists.requested.map((item) => ({ ...item })),
      };
      return driver;
    },
    returnDriver: async (userId) => {
      const driver = lists.former.find((item) => item.userId === userId);
      if (!driver) {
        throw new Error("missing");
      }
      lists = {
        current: lists.current.map((item) => ({ ...item })),
        former: lists.former.map((item) => ({ ...item })),
        requested: lists.requested.some((item) => item.userId === userId)
          ? lists.requested.map((item) => ({ ...item }))
          : [...lists.requested, driver],
      };
      return driver;
    },
    readJoinRequest: async () => null,
    confirmJoinRequest: async () => {
      throw new Error("missing");
    },
  };

  return { api, calls };
}

async function renderDrivers(api: TeamApi, actorUserId?: string) {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const driversRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.drivers,
    component: () => <DriversPage api={api} actorUserId={actorUserId} />,
  });
  const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.settings,
    component: () => <h1>{teamMessages.backToSettings}</h1>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([driversRoute, settingsRoute]),
    history: createMemoryHistory({ initialEntries: [paths.drivers] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

describe("DriversPage", () => {
  it("показывает оба списка, пустой номер и не выводит userId", async () => {
    const { api } = createApi({ current: [maria], former: [ilya], requested: [] });
    await renderDrivers(api);

    expect(await screen.findByRole("heading", { name: teamMessages.title })).toBeTruthy();
    expect(screen.getByRole("tab", { name: teamMessages.current }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: teamMessages.former })).toBeTruthy();
    expect(screen.getByRole("tab", { name: teamMessages.requested })).toBeTruthy();
    expect(screen.getByRole("link", { name: teamMessages.backToSettings }).getAttribute("href")).toBe(paths.settings);
    expect(screen.getByRole("link", { name: teamMessages.backToSettings }).className).toContain("min-h-touch");
    expect(screen.getByRole("button", { name: teamMessages.add }).className).toContain("min-h-touch");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);

    const current = screen.getByText(maria.name).closest("li");
    const lines = current?.querySelectorAll("p");
    expect(lines?.[0]?.textContent).toBe(maria.name);
    expect(lines?.[1]?.textContent).toBe("");
    expect(lines?.[2]?.textContent).toBe(maria.email);
    expect(current?.textContent).not.toContain(maria.userId);
    expect(current?.querySelector("img")).toBeNull();
    expect(screen.getByRole("button", { name: teamMessages.exclude }).className).toContain("min-h-touch");

    fireEvent.click(screen.getByRole("tab", { name: teamMessages.former }));
    const former = screen.getByText(`${ilya.firstName} ${ilya.lastName}`).closest("li");
    expect(former?.textContent).toContain(ilya.lastName);
    expect(former?.textContent).toContain(ilya.phone);
    expect(former?.textContent).toContain(ilya.email);
    expect(former?.textContent).not.toContain(ilya.userId);
    expect(former?.querySelector("img")?.getAttribute("src")).toBe(ilya.image);
    expect(screen.getByRole("button", { name: teamMessages.returnDriver }).className).toContain("min-h-touch");
    expect(screen.queryByRole("button", { name: teamMessages.exclude })).toBeNull();
  });

  it("владелец есть в списке сейчас в парке и без кнопки исключить", async () => {
    const owner = person({
      userId: "user-owner",
      name: "Ольга",
      phone: "+7 900 000-00-01",
      email: "olga@example.com",
    });
    const { api } = createApi({ current: [owner, maria], former: [], requested: [] });
    await renderDrivers(api, owner.userId);

    const ownerRow = (await screen.findByText(owner.name)).closest("li");
    expect(ownerRow?.textContent).toContain(owner.email);
    expect(ownerRow?.textContent).toContain(owner.phone);
    expect(ownerRow?.querySelector("button")).toBeNull();
    expect(screen.getAllByRole("button", { name: teamMessages.exclude })).toHaveLength(1);
  });

  it("исключение и возврат переносят человека между списками", async () => {
    const { api } = createApi({ current: [maria], former: [], requested: [] });
    await renderDrivers(api);

    fireEvent.click(await screen.findByRole("button", { name: teamMessages.exclude }));
    fireEvent.click(screen.getByRole("tab", { name: teamMessages.former }));
    expect(await screen.findByRole("button", { name: teamMessages.returnDriver })).toBeTruthy();
    expect(screen.queryByRole("button", { name: teamMessages.exclude })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: teamMessages.returnDriver }));
    expect(await screen.findByText(maria.name)).toBeTruthy();
    expect(screen.getByRole("tab", { name: teamMessages.requested }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("button", { name: teamMessages.exclude })).toBeNull();
    expect(screen.queryByRole("button", { name: teamMessages.returnDriver })).toBeNull();
  });

  it("показывает три сообщения поля", async () => {
    const { api, calls } = createApi({ current: [], former: [], requested: [] }, (query) => {
      if (query === "missing@example.com") {
        return new Error("missing");
      }
      if (query === "taken@example.com") {
        return new Error("conflict");
      }
      return null;
    });
    await renderDrivers(api);

    const input = await screen.findByRole("textbox", { name: teamMessages.query });
    fireEvent.click(screen.getByRole("button", { name: teamMessages.add }));
    expect(screen.getByText(teamMessages.invalid)).toBeTruthy();
    expect(calls.add).toBe(0);

    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: teamMessages.add }));
    expect(screen.getByText(teamMessages.invalid)).toBeTruthy();
    expect(calls.add).toBe(0);

    fireEvent.change(input, { target: { value: "missing@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: teamMessages.add }));
    expect(await screen.findByText(teamMessages.missing)).toBeTruthy();

    fireEvent.change(input, { target: { value: "taken@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: teamMessages.add }));
    expect(await screen.findByText(teamMessages.conflict)).toBeTruthy();
  });

  it("возврат уже состоящего показывает, что человек уже в таксопарке", async () => {
    const api: TeamApi = {
      list: async () => ({ current: [], former: [ilya], requested: [] }),
      add: async () => {
        throw new Error("unused");
      },
      exclude: async () => {
        throw new Error("unused");
      },
      returnDriver: async () => {
        throw new Error("conflict");
      },
      readJoinRequest: async () => null,
      confirmJoinRequest: async () => {
        throw new Error("unused");
      },
    };
    await renderDrivers(api);

    fireEvent.click(await screen.findByRole("tab", { name: teamMessages.former }));
    fireEvent.click(screen.getByRole("button", { name: teamMessages.returnDriver }));
    expect(await screen.findByText(teamMessages.conflict)).toBeTruthy();
    expect(screen.getByRole("button", { name: teamMessages.returnDriver })).toBeTruthy();
  });
});
