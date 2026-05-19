import { vi } from "vitest";
import {
  InvalidPromoteToAdminRoleError,
  PromoteToAdminUserNotFoundError,
} from "@/users/application/promote-to-admin/promote-to-admin.errors";
import { PromoteToAdminUseCase } from "@/users/application/promote-to-admin/promote-to-admin.use-case";
import { User } from "@/users/domain/user.entity";
import type { IUserRepository } from "@/users/domain/user.repository";
import { UserEmail } from "@/users/domain/user-email.value-object";
import { UserName } from "@/users/domain/user-name.value-object";

const USER_ID = "00000000-0000-0000-0000-000000000001";

function makeRepo(updatedUser: User | null): IUserRepository {
  return {
    create: vi.fn(),
    findByEmail: vi.fn().mockResolvedValue(null),
    findById: vi.fn().mockResolvedValue(null),
    updateProfileById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    updateRoleById: vi.fn().mockResolvedValue(updatedUser),
  };
}

describe("PromoteToAdminUseCase", () => {
  it("rejects promotion to unsupported roles", async () => {
    const repo = makeRepo(null);
    const useCase = new PromoteToAdminUseCase(repo);

    await expect(
      useCase.execute(USER_ID, { role: "super_admin" } as never)
    ).rejects.toThrow(InvalidPromoteToAdminRoleError);
    expect(repo.updateRoleById).not.toHaveBeenCalled();
  });

  it("throws when the connected user no longer exists", async () => {
    const repo = makeRepo(null);
    const useCase = new PromoteToAdminUseCase(repo);

    await expect(useCase.execute(USER_ID, { role: "admin" })).rejects.toThrow(
      PromoteToAdminUserNotFoundError
    );
  });

  it("promotes the target user to admin", async () => {
    const repo = makeRepo(
      new User(
        USER_ID,
        UserName.create("User"),
        UserEmail.create("user@example.com"),
        "hash",
        "admin"
      )
    );
    const useCase = new PromoteToAdminUseCase(repo);

    await expect(useCase.execute(USER_ID, { role: "admin" })).resolves.toEqual({
      id: USER_ID,
      email: "user@example.com",
      name: "User",
      role: "admin",
    });
    expect(repo.updateRoleById).toHaveBeenCalledWith(USER_ID, "admin");
  });
});
