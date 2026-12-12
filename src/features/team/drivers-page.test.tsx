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

const maria: Driver = {
  userId: "user-maria",
  name: "Мария Соколова",
  phone: null,
  email: "maria@example.com",
};

const ilya: Driver = {
  userId: "user-ilya",
  name: "Илья Орлов",
  phone: "+7 (999) 123-45-67",
  email: "ilya@example.com",
};

function createApi(initial: DriverLists, addError?: (query: string) => Error | null) {
  let lists: DriverLists = {
    current: initial.current.map((driver) => ({ ...driver })),
    former: initial.former.map((driver) => ({ ...driver })),
  };
  const calls = { add: 0 };

  const api: TeamApi = {
    list: async () => ({
      current: lists.current.map((driver) => ({ ...driver })),
      former: lists.former.map((driver) => ({ ...driver })),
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
      };
      return driver;
    },
    returnDriver: async (userId) => {
      const driver = lists.former.find((item) => item.userId === userId);
      if (!driver) {
        throw new Error("missing");
      }
      lists = {
        current: [...lists.current, driver],
        former: lists.former.filter((item) => item.userId !== userId),
      };
      return driver;
    },
  };

  return { api, calls };
}

async function renderDrivers(api: TeamApi) {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const driversRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: paths.drivers,
    component: () => <DriversPage api={api} />,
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
    const { api } = createApi({ current: [maria], former: [ilya] });
    await renderDrivers(api);

    expect(await screen.findByRole("heading", { name: teamMessages.title })).toBeTruthy();
    expect(screen.getByRole("heading", { name: teamMessages.current })).toBeTruthy();
    expect(screen.getByRole("heading", { name: teamMessages.former })).toBeTruthy();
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
    expect(screen.getByText(ilya.phone ?? "")).toBeTruthy();
    expect(screen.getByText(ilya.email)).toBeTruthy();
    expect(screen.queryByText(ilya.userId)).toBeNull();
    expect(screen.getByRole("button", { name: teamMessages.exclude }).className).toContain("min-h-touch");
    expect(screen.getByRole("button", { name: teamMessages.returnDriver }).className).toContain("min-h-touch");
  });

  it("исключение и возврат переносят человека между списками", async () => {
    const { api } = createApi({ current: [maria], former: [] });
    await renderDrivers(api);

    fireEvent.click(await screen.findByRole("button", { name: teamMessages.exclude }));
    expect(await screen.findByRole("button", { name: teamMessages.returnDriver })).toBeTruthy();
    expect(screen.queryByRole("button", { name: teamMessages.exclude })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: teamMessages.returnDriver }));
    expect(await screen.findByRole("button", { name: teamMessages.exclude })).toBeTruthy();
    expect(screen.queryByRole("button", { name: teamMessages.returnDriver })).toBeNull();
  });

  it("показывает три сообщения поля", async () => {
    const { api, calls } = createApi({ current: [], former: [] }, (query) => {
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
      list: async () => ({ current: [], former: [ilya] }),
      add: async () => {
        throw new Error("unused");
      },
      exclude: async () => {
        throw new Error("unused");
      },
      returnDriver: async () => {
        throw new Error("conflict");
      },
    };
    await renderDrivers(api);

    fireEvent.click(await screen.findByRole("button", { name: teamMessages.returnDriver }));
    expect(await screen.findByText(teamMessages.conflict)).toBeTruthy();
    expect(screen.getByRole("button", { name: teamMessages.returnDriver })).toBeTruthy();
  });
});
