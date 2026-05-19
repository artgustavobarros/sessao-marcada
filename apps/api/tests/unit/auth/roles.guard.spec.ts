import { ForbiddenException } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { vi } from "vitest";
import { ROLES_KEY } from "@/auth/roles.decorator";
import { RolesGuard } from "@/auth/roles.guard";

function makeContext(
  user: { id: string; role: string } | undefined,
  handler = vi.fn()
) {
  return {
    getHandler: () => handler,
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as never;
}

function makeReflector(roles: string[] | undefined) {
  return {
    getAllAndOverride: vi.fn().mockReturnValue(roles),
  } as unknown as Reflector;
}

describe("RolesGuard", () => {
  it("allows when no @Roles() metadata set", () => {
    const guard = new RolesGuard(makeReflector(undefined));
    expect(guard.canActivate(makeContext(undefined))).toBe(true);
  });

  it("allows when @Roles() is empty array", () => {
    const guard = new RolesGuard(makeReflector([]));
    expect(guard.canActivate(makeContext(undefined))).toBe(true);
  });

  it("allows admin user on @Roles('admin') route", () => {
    const guard = new RolesGuard(makeReflector(["admin"]));
    expect(guard.canActivate(makeContext({ id: "uuid", role: "admin" }))).toBe(
      true
    );
  });

  it("allows super_admin user on @Roles('admin') route", () => {
    const guard = new RolesGuard(makeReflector(["admin"]));
    expect(
      guard.canActivate(makeContext({ id: "uuid", role: "super_admin" }))
    ).toBe(true);
  });

  it("throws ForbiddenException for guest user on @Roles('admin') route", () => {
    const guard = new RolesGuard(makeReflector(["admin"]));
    expect(() =>
      guard.canActivate(makeContext({ id: "uuid", role: "guest" }))
    ).toThrow(ForbiddenException);
  });

  it("throws ForbiddenException when no user on @Roles('admin') route", () => {
    const guard = new RolesGuard(makeReflector(["admin"]));
    expect(() => guard.canActivate(makeContext(undefined))).toThrow(
      ForbiddenException
    );
  });

  it("reads metadata using ROLES_KEY", () => {
    const reflector = makeReflector(["admin"]);
    const guard = new RolesGuard(reflector);
    const ctx = makeContext({ id: "uuid", role: "admin" });
    guard.canActivate(ctx);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      ROLES_KEY,
      expect.any(Array)
    );
  });
});
