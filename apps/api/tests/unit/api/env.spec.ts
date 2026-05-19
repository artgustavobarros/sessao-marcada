import { vi } from "vitest";

const FRONTEND_URL_REGEX = /FRONTEND_URL/;
const ARCHIVE_EVENT_PASSWORD_REGEX = /ARCHIVE_EVENT_PASSWORD/;
const USER_ACCESS_TOKEN_SECRET_REGEX = /USER_ACCESS_TOKEN_SECRET/;
const USER_REFRESH_TOKEN_SECRET_REGEX = /USER_REFRESH_TOKEN_SECRET/;

function importEnvModule() {
  vi.resetModules();
  return import("@/env");
}

describe("API env validation", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  it("throws when FRONTEND_URL is missing", async () => {
    delete process.env.FRONTEND_URL;
    process.env.USER_ACCESS_TOKEN_SECRET =
      "test-user-access-token-secret-32-chars";
    process.env.USER_REFRESH_TOKEN_SECRET =
      "test-user-refresh-token-secret-32-chars";
    process.env.DATABASE_URL =
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada";
    process.env.ARCHIVE_EVENT_PASSWORD = "test-archive-password";
    process.env.PORT = "3001";

    await expect(importEnvModule()).rejects.toThrow(FRONTEND_URL_REGEX);
  });

  it("throws when USER_ACCESS_TOKEN_SECRET is missing", async () => {
    delete process.env.USER_ACCESS_TOKEN_SECRET;
    process.env.USER_REFRESH_TOKEN_SECRET =
      "test-user-refresh-token-secret-32-chars";
    process.env.DATABASE_URL =
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada";
    process.env.ARCHIVE_EVENT_PASSWORD = "test-archive-password";
    process.env.PORT = "3001";
    process.env.FRONTEND_URL = "http://localhost:3000";

    await expect(importEnvModule()).rejects.toThrow(
      USER_ACCESS_TOKEN_SECRET_REGEX
    );
  });

  it("throws when USER_REFRESH_TOKEN_SECRET is missing", async () => {
    delete process.env.USER_REFRESH_TOKEN_SECRET;
    process.env.USER_ACCESS_TOKEN_SECRET =
      "test-user-access-token-secret-32-chars";
    process.env.DATABASE_URL =
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada";
    process.env.ARCHIVE_EVENT_PASSWORD = "test-archive-password";
    process.env.PORT = "3001";
    process.env.FRONTEND_URL = "http://localhost:3000";

    await expect(importEnvModule()).rejects.toThrow(
      USER_REFRESH_TOKEN_SECRET_REGEX
    );
  });

  it("throws when ARCHIVE_EVENT_PASSWORD is missing", async () => {
    delete process.env.ARCHIVE_EVENT_PASSWORD;
    process.env.USER_ACCESS_TOKEN_SECRET =
      "test-user-access-token-secret-32-chars";
    process.env.USER_REFRESH_TOKEN_SECRET =
      "test-user-refresh-token-secret-32-chars";
    process.env.DATABASE_URL =
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada";
    process.env.PORT = "3001";
    process.env.FRONTEND_URL = "http://localhost:3000";

    await expect(importEnvModule()).rejects.toThrow(
      ARCHIVE_EVENT_PASSWORD_REGEX
    );
  });

  it("exports validated env when required vars are present", async () => {
    process.env.USER_ACCESS_TOKEN_SECRET =
      "test-user-access-token-secret-32-chars";
    process.env.USER_REFRESH_TOKEN_SECRET =
      "test-user-refresh-token-secret-32-chars";
    process.env.USER_ACCESS_TOKEN_TTL_SECONDS = "120";
    process.env.USER_REFRESH_TOKEN_TTL_SECONDS = "240";
    process.env.DATABASE_URL =
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada";
    process.env.ARCHIVE_EVENT_PASSWORD = "test-archive-password";
    process.env.PORT = "3001";
    process.env.FRONTEND_URL = "http://localhost:3000";

    const { env } = await importEnvModule();

    expect(env.USER_ACCESS_TOKEN_SECRET).toBe(
      "test-user-access-token-secret-32-chars"
    );
    expect(env.USER_REFRESH_TOKEN_SECRET).toBe(
      "test-user-refresh-token-secret-32-chars"
    );
    expect(env.USER_ACCESS_TOKEN_TTL_SECONDS).toBe(120);
    expect(env.USER_REFRESH_TOKEN_TTL_SECONDS).toBe(240);
    expect(env.DATABASE_URL).toBe(
      "postgresql://sessao:sessao@localhost:5432/sessao_marcada"
    );
    expect(env.ARCHIVE_EVENT_PASSWORD).toBe("test-archive-password");
    expect(env.PORT).toBe(3001);
    expect(env.FRONTEND_URL).toBe("http://localhost:3000");
  });
});
