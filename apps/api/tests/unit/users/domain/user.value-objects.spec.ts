import { describe, expect, it } from "vitest";
import {
  InvalidUserEmailError,
  UserEmail,
} from "@/users/domain/user-email.value-object";
import {
  InvalidUserNameError,
  UserName,
} from "@/users/domain/user-name.value-object";
import {
  InvalidUserPasswordError,
  UserPassword,
} from "@/users/domain/user-password.value-object";
import { InvalidUserRoleError, parseUserRole } from "@/users/domain/user-role";

describe("user value objects", () => {
  it("normalizes email", () => {
    expect(UserEmail.create("  USER@Example.COM  ").toString()).toBe(
      "user@example.com"
    );
  });

  it("rejects invalid email", () => {
    expect(() => UserEmail.create("not-email")).toThrow(InvalidUserEmailError);
  });

  it("normalizes user names", () => {
    expect(UserName.create("  Arthur  ").toString()).toBe("Arthur");
  });

  it("creates a fallback user name from email local part", () => {
    expect(UserName.fromEmailLocalPart("common@example.com").toString()).toBe(
      "common"
    );
  });

  it("rejects invalid user names", () => {
    expect(() => UserName.create("   ")).toThrow(InvalidUserNameError);
    expect(() => UserName.create("a".repeat(121))).toThrow(
      InvalidUserNameError
    );
  });

  it("accepts valid password", () => {
    expect(UserPassword.create("secret123").toString()).toBe("secret123");
  });

  it("rejects short password", () => {
    expect(() => UserPassword.create("short")).toThrow(
      InvalidUserPasswordError
    );
  });

  it("parses supported roles", () => {
    expect(parseUserRole("super_admin")).toBe("super_admin");
    expect(parseUserRole("admin")).toBe("admin");
    expect(parseUserRole("guest")).toBe("guest");
  });

  it("rejects unsupported roles", () => {
    expect(() => parseUserRole("owner")).toThrow(InvalidUserRoleError);
  });
});
