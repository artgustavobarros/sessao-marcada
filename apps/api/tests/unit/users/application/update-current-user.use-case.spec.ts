import { vi } from "vitest";
import {
  DuplicateUpdateUserEmailError,
  UpdateCurrentUserNotFoundError,
} from "@/users/application/update-current-user/update-current-user.errors";
import { UpdateCurrentUserUseCase } from "@/users/application/update-current-user/update-current-user.use-case";
import { User } from "@/users/domain/user.entity";
import type { IUserRepository } from "@/users/domain/user.repository";
import { UserEmail } from "@/users/domain/user-email.value-object";
import {
  InvalidUserNameError,
  UserName,
} from "@/users/domain/user-name.value-object";
import { InvalidUserPasswordError } from "@/users/domain/user-password.value-object";
import type { PasswordHasher } from "@/users/infrastructure/password-hasher";

const USER_ID = "00000000-0000-0000-0000-000000000001";

function makeRepo(
  result: Awaited<ReturnType<IUserRepository["updateProfileById"]>>
): IUserRepository {
  return {
    create: vi.fn(),
    findByEmail: vi.fn().mockResolvedValue(null),
    findById: vi.fn().mockResolvedValue(null),
    updateProfileById: vi.fn().mockResolvedValue(result),
    updateRoleById: vi.fn().mockResolvedValue(null),
  };
}

function makeUser(
  overrides: { email?: string; name?: string; passwordHash?: string } = {}
) {
  return new User(
    USER_ID,
    UserName.create(overrides.name ?? "Updated User"),
    UserEmail.create(overrides.email ?? "updated@example.com"),
    overrides.passwordHash ?? "hashed-new-password",
    "guest"
  );
}

function makePasswordHasher(): PasswordHasher {
  return {
    hash: vi.fn().mockResolvedValue("hashed-new-password"),
    verify: vi.fn().mockResolvedValue(false),
  } as unknown as PasswordHasher;
}

describe("UpdateCurrentUserUseCase", () => {
  it("updates profile fields and returns public identity", async () => {
    const repo = makeRepo({ success: true, user: makeUser() });
    const passwordHasher = makePasswordHasher();
    const useCase = new UpdateCurrentUserUseCase(repo, passwordHasher);

    await expect(
      useCase.execute(USER_ID, {
        email: "UPDATED@example.com",
        name: " Updated User ",
        password: "secret123",
      })
    ).resolves.toEqual({
      id: USER_ID,
      email: "updated@example.com",
      name: "Updated User",
      role: "guest",
    });
    expect(passwordHasher.hash).toHaveBeenCalledWith("secret123");
    expect(repo.updateProfileById).toHaveBeenCalledWith(USER_ID, {
      email: "updated@example.com",
      name: "Updated User",
      passwordHash: "hashed-new-password",
    });
  });

  it("updates only provided fields", async () => {
    const repo = makeRepo({
      success: true,
      user: makeUser({ name: "Renamed User" }),
    });
    const passwordHasher = makePasswordHasher();
    const useCase = new UpdateCurrentUserUseCase(repo, passwordHasher);

    await useCase.execute(USER_ID, { name: "Renamed User" });

    expect(passwordHasher.hash).not.toHaveBeenCalled();
    expect(repo.updateProfileById).toHaveBeenCalledWith(USER_ID, {
      email: undefined,
      name: "Renamed User",
      passwordHash: undefined,
    });
  });

  it("maps repository duplicate email and missing user results", async () => {
    await expect(
      new UpdateCurrentUserUseCase(
        makeRepo({ success: false, reason: "duplicate_email" }),
        makePasswordHasher()
      ).execute(USER_ID, { email: "taken@example.com" })
    ).rejects.toThrow(DuplicateUpdateUserEmailError);

    await expect(
      new UpdateCurrentUserUseCase(
        makeRepo({ success: false, reason: "not_found" }),
        makePasswordHasher()
      ).execute(USER_ID, { name: "User" })
    ).rejects.toThrow(UpdateCurrentUserNotFoundError);
  });

  it("rejects invalid name and password before persistence", async () => {
    const repo = makeRepo({ success: true, user: makeUser() });
    const useCase = new UpdateCurrentUserUseCase(repo, makePasswordHasher());

    await expect(useCase.execute(USER_ID, { name: "" })).rejects.toThrow(
      InvalidUserNameError
    );
    await expect(
      useCase.execute(USER_ID, { password: "short" })
    ).rejects.toThrow(InvalidUserPasswordError);
    expect(repo.updateProfileById).not.toHaveBeenCalled();
  });
});
