import type { IUserRepository } from "../../domain/user.repository";
import { UserEmail } from "../../domain/user-email.value-object";
import { UserName } from "../../domain/user-name.value-object";
import { UserPassword } from "../../domain/user-password.value-object";
import type { PasswordHasher } from "../../infrastructure/password-hasher";
import type { UpdateCurrentUserDto } from "./update-current-user.dto";
import {
  DuplicateUpdateUserEmailError,
  UpdateCurrentUserNotFoundError,
} from "./update-current-user.errors";

export interface UpdateCurrentUserResult {
  email: string;
  id: string;
  name: string;
  role: string;
}

export class UpdateCurrentUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(
    userId: string,
    dto: UpdateCurrentUserDto
  ): Promise<UpdateCurrentUserResult> {
    const email =
      dto.email === undefined
        ? undefined
        : UserEmail.create(dto.email).toString();
    const name =
      dto.name === undefined ? undefined : UserName.create(dto.name).toString();
    const password =
      dto.password === undefined
        ? undefined
        : UserPassword.create(dto.password);
    const passwordHash = password
      ? await this.passwordHasher.hash(password.toString())
      : undefined;

    const result = await this.userRepository.updateProfileById(userId, {
      email,
      name,
      passwordHash,
    });

    if (!result.success) {
      if (result.reason === "duplicate_email") {
        throw new DuplicateUpdateUserEmailError();
      }

      throw new UpdateCurrentUserNotFoundError();
    }

    return {
      id: result.user.id,
      email: result.user.email.toString(),
      name: result.user.name.toString(),
      role: result.user.role,
    };
  }
}
