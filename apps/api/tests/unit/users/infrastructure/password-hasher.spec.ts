import { describe, expect, it } from "vitest";
import { PasswordHasher } from "@/users/infrastructure/password-hasher";

describe("PasswordHasher", () => {
  it("hashes and verifies a password", async () => {
    const hasher = new PasswordHasher();
    const hash = await hasher.hash("secret123");

    expect(hash).not.toBe("secret123");
    await expect(hasher.verify("secret123", hash)).resolves.toBe(true);
    await expect(hasher.verify("wrong-password", hash)).resolves.toBe(false);
  });
});
