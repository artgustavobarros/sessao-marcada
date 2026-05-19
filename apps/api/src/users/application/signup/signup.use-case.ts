import type { IUserRepository } from "../../domain/user.repository";
import { UserEmail } from "../../domain/user-email.value-object";
import { UserName } from "../../domain/user-name.value-object";
import { UserPassword } from "../../domain/user-password.value-object";
import type { PasswordHasher } from "../../infrastructure/password-hasher";
import type {
  SessionTokenService,
  SessionTokens,
} from "../session/session-token.service";
import type { SignUpDto } from "./signup.dto";
import { DuplicateUserEmailError } from "./signup.errors";

export class SignUpUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessionTokenService: SessionTokenService
  ) {}

  async execute(dto: SignUpDto): Promise<SessionTokens> {
    const email = UserEmail.create(dto.email);
    const name = dto.name
      ? UserName.create(dto.name)
      : UserName.fromEmailLocalPart(email.toString());
    const password = UserPassword.create(dto.password);
    const passwordHash = await this.passwordHasher.hash(password.toString());

    const result = await this.userRepository.create({
      email: email.toString(),
      name: name.toString(),
      passwordHash,
      role: "guest",
    });

    if (!result.success) {
      throw new DuplicateUserEmailError();
    }

    return this.sessionTokenService.issue({
      id: result.user.id,
      email: result.user.email.toString(),
      name: result.user.name.toString(),
      role: result.user.role,
    });
  }
}
