import type { IUserRepository } from "../../domain/user.repository";
import { UserEmail } from "../../domain/user-email.value-object";
import type { PasswordHasher } from "../../infrastructure/password-hasher";
import type {
  SessionTokenService,
  SessionTokens,
} from "../session/session-token.service";
import type { LoginDto } from "./login.dto";
import { InvalidLoginCredentialsError } from "./login.errors";

export type LoginResult = SessionTokens;

export class LoginUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessionTokenService: SessionTokenService
  ) {}

  async execute(dto: LoginDto): Promise<LoginResult> {
    const email = UserEmail.create(dto.email);
    const user = await this.userRepository.findByEmail(email.toString());

    if (!user) {
      throw new InvalidLoginCredentialsError();
    }

    const passwordMatches = await this.passwordHasher.verify(
      dto.password,
      user.passwordHash
    );

    if (!passwordMatches) {
      throw new InvalidLoginCredentialsError();
    }

    return this.sessionTokenService.issue({
      id: user.id,
      email: user.email.toString(),
      name: user.name.toString(),
      role: user.role,
    });
  }
}
