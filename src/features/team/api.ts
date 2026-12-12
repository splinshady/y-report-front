import { z } from "zod";
import { apiPaths } from "../../lib/api-paths";

export const driverSchema = z.object({
  userId: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string(),
});

export const driversResponseSchema = z.object({
  current: z.array(driverSchema),
  former: z.array(driverSchema),
});

const teamErrorSchema = z.object({
  error: z.enum(["unauthorized", "forbidden", "invalid", "missing", "conflict"]),
});

export type Driver = z.infer<typeof driverSchema>;

export type DriverLists = z.infer<typeof driversResponseSchema>;

export type TeamApi = {
  list: () => Promise<DriverLists>;
  add: (query: string) => Promise<Driver>;
  exclude: (userId: string) => Promise<Driver>;
  returnDriver: (userId: string) => Promise<Driver>;
};

export function driverQueryError(query: string): "invalid" | null {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return "invalid";
  }
  if (!trimmed.includes("@") && !/\d/.test(trimmed)) {
    return "invalid";
  }
  return null;
}

async function refuse(response: Response): Promise<never> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = teamErrorSchema.safeParse(body);
  if (
    parsed.success &&
    (parsed.data.error === "invalid" || parsed.data.error === "missing" || parsed.data.error === "conflict")
  ) {
    throw new Error(parsed.data.error);
  }
  throw new Error("Team request failed");
}

async function readDriver(response: Response): Promise<Driver> {
  if (!response.ok) {
    return refuse(response);
  }
  return driverSchema.parse(await response.json());
}

export const teamApi: TeamApi = {
  async list() {
    const response = await fetch(apiPaths.teamDrivers, { credentials: "include" });
    if (!response.ok) {
      return refuse(response);
    }
    return driversResponseSchema.parse(await response.json());
  },
  async add(query) {
    if (driverQueryError(query)) {
      throw new Error("invalid");
    }
    const response = await fetch(apiPaths.teamDrivers, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: query.trim() }),
    });
    return readDriver(response);
  },
  async exclude(userId) {
    const response = await fetch(apiPaths.teamDriverExclude(userId), {
      method: "POST",
      credentials: "include",
    });
    return readDriver(response);
  },
  async returnDriver(userId) {
    const response = await fetch(apiPaths.teamDriverReturn(userId), {
      method: "POST",
      credentials: "include",
    });
    return readDriver(response);
  },
};
