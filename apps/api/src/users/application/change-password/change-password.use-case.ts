import type { IUserRepository } from "../../domain/user.repository";
import { UserPassword } from "../../domain/user-password.value-object";
import type { PasswordHasher } from "../../infrastructure/password-hasher";
import type { ChangePasswordDto } from "./change-password.dto";
import {
  ChangePasswordUserNotFoundError,
  WrongCurrentPasswordError,
} from "./change-password.errors";

export class ChangePasswordUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new ChangePasswordUserNotFoundError();
    }

    const currentPasswordMatches = await this.passwordHasher.verify(
      dto.currentPassword,
      user.passwordHash
    );
    if (!currentPasswordMatches) {
      throw new WrongCurrentPasswordError();
    }

    const newPassword = UserPassword.create(dto.newPassword);
    const newPasswordHash = await this.passwordHasher.hash(
      newPassword.toString()
    );

    await this.userRepository.updateProfileById(userId, {
      passwordHash: newPasswordHash,
    });
  }
}
