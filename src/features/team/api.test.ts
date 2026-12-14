import { afterEach, describe, expect, it, vi } from "vitest";
import { apiPaths } from "../../lib/api-paths";
import { driverQueryError, teamApi } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

const driver = {
  userId: "user-1",
  name: "Мария",
  firstName: "Мария",
  lastName: "Соколова",
  phone: "+7 (999) 123-45-67",
  email: "maria@example.com",
  image: null,
};

describe("teamApi", () => {
  it("пустой запрос и строка без почты и цифр не уходят на сервер", () => {
    expect(driverQueryError("")).toBe("invalid");
    expect(driverQueryError("   ")).toBe("invalid");
    expect(driverQueryError("abc")).toBe("invalid");
    expect(driverQueryError("maria@example.com")).toBeNull();
    expect(driverQueryError("+7 999")).toBeNull();
  });

  it("читает списки и различает invalid, missing и conflict", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "POST" && url === apiPaths.teamDrivers) {
        const body = JSON.parse(String(init.body)) as { query: string };
        if (body.query === "a@") {
          return new Response(JSON.stringify({ error: "invalid" }), { status: 400 });
        }
        if (body.query === "missing@example.com") {
          return new Response(JSON.stringify({ error: "missing" }), { status: 404 });
        }
        if (body.query === "taken@example.com") {
          return new Response(JSON.stringify({ error: "conflict" }), { status: 409 });
        }
        return new Response(JSON.stringify(driver), { status: 201 });
      }
      if (url === apiPaths.teamDriverExclude("a/b c")) {
        return new Response(JSON.stringify(driver), { status: 200 });
      }
      if (url === apiPaths.teamDriverReturn("a/b c")) {
        return new Response(JSON.stringify({ ...driver, phone: null }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          current: [driver],
          former: [{ ...driver, userId: "user-2", phone: null, email: "old@example.com" }],
          requested: [],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(teamApi.add("   ")).rejects.toThrow("invalid");
    expect(fetchMock).not.toHaveBeenCalled();

    const lists = await teamApi.list();
    expect(lists.current[0]?.phone).toBe(driver.phone);
    expect(lists.former[0]?.phone).toBeNull();
    expect(lists.former[0]?.email).toBe("old@example.com");

    expect(await teamApi.add(" maria@example.com ")).toEqual(driver);
    await expect(teamApi.add("a@")).rejects.toThrow("invalid");
    await expect(teamApi.add("missing@example.com")).rejects.toThrow("missing");
    await expect(teamApi.add("taken@example.com")).rejects.toThrow("conflict");
    expect(await teamApi.exclude("a/b c")).toEqual(driver);
    expect((await teamApi.returnDriver("a/b c")).phone).toBeNull();

    expect(fetchMock).toHaveBeenNthCalledWith(1, apiPaths.teamDrivers, { credentials: "include" });
    expect(fetchMock).toHaveBeenNthCalledWith(2, apiPaths.teamDrivers, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "maria@example.com" }),
    });
    expect(fetchMock).toHaveBeenCalledWith(apiPaths.teamDriverExclude("a/b c"), {
      method: "POST",
      credentials: "include",
    });
    expect(apiPaths.teamDriverExclude("a/b c")).toBe("/api/team/drivers/a%2Fb%20c/exclude");
    expect(apiPaths.teamDriverReturn("a/b c")).toBe("/api/team/drivers/a%2Fb%20c/return");
  });
});
