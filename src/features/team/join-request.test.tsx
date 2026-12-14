import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { accountMessages } from "../../messages/account";
import { type Driver, type TeamApi } from "./api";
import { JoinRequestPanel } from "./join-request";

afterEach(() => {
  cleanup();
});

const driver: Driver = {
  userId: "user-1",
  name: "Мария",
  firstName: "Мария",
  lastName: null,
  phone: null,
  email: "maria@example.com",
  image: null,
};

function apiWith(request: { taxiParkName: string } | null): TeamApi {
  return {
    list: async () => ({ current: [], former: [], requested: [] }),
    add: async () => driver,
    exclude: async () => driver,
    returnDriver: async () => driver,
    readJoinRequest: async () => request,
    confirmJoinRequest: async () => driver,
  };
}

async function renderPanel(api: TeamApi) {
  const rootRoute = createRootRoute({
    component: () => <Outlet />,
  });
  const accountRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/account",
    component: () => <JoinRequestPanel api={api} />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([accountRoute]),
    history: createMemoryHistory({ initialEntries: ["/account"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
}

describe("JoinRequestPanel", () => {
  it("без запроса ничего не показывает", async () => {
    await renderPanel(apiWith(null));
    expect(screen.queryByRole("button", { name: accountMessages.confirmJoin })).toBeNull();
  });

  it("подтверждение убирает запрос", async () => {
    await renderPanel(apiWith({ taxiParkName: "Север" }));

    expect(await screen.findByText(accountMessages.joinRequest("Север"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: accountMessages.confirmJoin }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: accountMessages.confirmJoin })).toBeNull();
    });
    expect(screen.queryByText(accountMessages.joinRequest("Север"))).toBeNull();
  });
});
