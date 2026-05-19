import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";

export type AppEnvMode = "dev" | "test" | "prod";

function resolveEnvPath(mode: AppEnvMode): string | undefined {
  switch (mode) {
    case "dev":
      return [
        resolve(process.cwd(), ".env.dev"),
        resolve(process.cwd(), ".env"),
      ].find(existsSync);
    case "test":
      return [resolve(process.cwd(), ".env.test")].find(existsSync);
    case "prod":
      return;
    default:
      return;
  }
}

export function loadEnv(mode: AppEnvMode): void {
  const envPath = resolveEnvPath(mode);
  if (envPath) {
    config({ path: envPath, quiet: true });
  }
}
