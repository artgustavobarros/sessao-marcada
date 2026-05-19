import axios, {
  type AxiosAdapter,
  AxiosError,
  type AxiosResponse,
} from "axios";
import { describe, expect, it, vi } from "vitest";
import { setupAuthRefreshInterceptor } from "../../../src/lib/api";

vi.mock("@/env", () => ({
  env: {
    VITE_API_URL: "https://api.example.test",
    VITE_WEB_URL: "https://web.example.test",
  },
}));

function response(
  config: Parameters<AxiosAdapter>[0],
  status: number,
  data: unknown
): AxiosResponse {
  return {
    config,
    data,
    headers: {},
    status,
    statusText: String(status),
  };
}

function rejectResponse(config: Parameters<AxiosAdapter>[0], status: number) {
  const res = response(config, status, { message: "Unauthorized" });
  return new AxiosError(
    "Request failed",
    AxiosError.ERR_BAD_REQUEST,
    config,
    {},
    res
  );
}

describe("auth refresh interceptor", () => {
  it("refreshes once and retries the original request", async () => {
    const calls: string[] = [];
    const client = axios.create({
      adapter: (config) => {
        calls.push(config.url ?? "");

        if (config.url === "/events" && calls.length === 1) {
          return Promise.reject(rejectResponse(config, 401));
        }

        if (config.url === "/auth/refresh") {
          return Promise.resolve(
            response(config, 200, {
              user: {
                email: "user@example.com",
                id: "user-1",
                name: "User",
                role: "guest",
              },
            })
          );
        }

        return Promise.resolve(response(config, 200, [{ id: "event-1" }]));
      },
    });
    setupAuthRefreshInterceptor(client);

    const res = await client.get("/events");

    expect(res.data).toEqual([{ id: "event-1" }]);
    expect(calls).toEqual(["/events", "/auth/refresh", "/events"]);
  });

  it("does not retry the original request when refresh fails", async () => {
    const calls: string[] = [];
    const client = axios.create({
      adapter: (config) => {
        calls.push(config.url ?? "");
        return Promise.reject(rejectResponse(config, 401));
      },
    });
    setupAuthRefreshInterceptor(client);

    await expect(client.get("/events")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(calls).toEqual(["/events", "/auth/refresh"]);
  });

  it("shares one refresh request across concurrent retries", async () => {
    const calls: string[] = [];
    let eventFailures = 0;
    const client = axios.create({
      adapter: (config) => {
        calls.push(config.url ?? "");

        if (config.url === "/events" && eventFailures < 2) {
          eventFailures += 1;
          return Promise.reject(rejectResponse(config, 401));
        }

        if (config.url === "/auth/refresh") {
          return Promise.resolve(
            response(config, 200, {
              user: {
                email: "user@example.com",
                id: "user-1",
                name: "User",
                role: "guest",
              },
            })
          );
        }

        return Promise.resolve(response(config, 200, [{ id: "event-1" }]));
      },
    });
    setupAuthRefreshInterceptor(client);

    await Promise.all([client.get("/events"), client.get("/events")]);

    expect(calls.filter((call) => call === "/auth/refresh")).toHaveLength(1);
    expect(calls.filter((call) => call === "/events")).toHaveLength(4);
  });
});
