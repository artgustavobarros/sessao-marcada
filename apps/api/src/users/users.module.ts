import { Module } from "@nestjs/common";
import { ConnectedUserTokenService } from "../auth/connected-user-token.service";
import { DrizzleRefreshTokenRepository } from "../auth/drizzle-refresh-token.repository";
import { REFRESH_TOKEN_REPOSITORY } from "../auth/refresh-token.repository";
import { DRIZZLE, type DrizzleDb } from "../database/database.module";
import { ChangePasswordUseCase } from "./application/change-password/change-password.use-case";
import { GetAllUsersUseCase } from "./application/get-all-users/get-all-users.use-case";
import { LoginUseCase } from "./application/login/login.use-case";
import { PromoteToAdminUseCase } from "./application/promote-to-admin/promote-to-admin.use-case";
import { RefreshSessionUseCase } from "./application/refresh-session/refresh-session.use-case";
import { SessionTokenService } from "./application/session/session-token.service";
import { SignUpUseCase } from "./application/signup/signup.use-case";
import { UpdateCurrentUserUseCase } from "./application/update-current-user/update-current-user.use-case";
import { USER_REPOSITORY } from "./domain/user.repository";
import { DrizzleUserRepository } from "./infrastructure/drizzle-user.repository";
import { PasswordHasher } from "./infrastructure/password-hasher";
import { UsersController } from "./presentation/users.controller";

@Module({
  controllers: [UsersController],
  providers: [
    ConnectedUserTokenService,
    PasswordHasher,
    DrizzleUserRepository,
    {
      provide: DrizzleRefreshTokenRepository,
      useFactory: (db: DrizzleDb) => new DrizzleRefreshTokenRepository(db),
      inject: [DRIZZLE],
    },
    {
      provide: USER_REPOSITORY,
      useExisting: DrizzleUserRepository,
    },
    {
      provide: REFRESH_TOKEN_REPOSITORY,
      useExisting: DrizzleRefreshTokenRepository,
    },
    {
      provide: SessionTokenService,
      useFactory: (
        tokenService: ConnectedUserTokenService,
        refreshTokenRepository: DrizzleRefreshTokenRepository,
        userRepository: DrizzleUserRepository
      ) =>
        new SessionTokenService(
          tokenService,
          refreshTokenRepository,
          userRepository
        ),
      inject: [
        ConnectedUserTokenService,
        DrizzleRefreshTokenRepository,
        DrizzleUserRepository,
      ],
    },
    {
      provide: LoginUseCase,
      useFactory: (
        repo: DrizzleUserRepository,
        passwordHasher: PasswordHasher,
        sessionTokenService: SessionTokenService
      ) => new LoginUseCase(repo, passwordHasher, sessionTokenService),
      inject: [DrizzleUserRepository, PasswordHasher, SessionTokenService],
    },
    {
      provide: SignUpUseCase,
      useFactory: (
        repo: DrizzleUserRepository,
        passwordHasher: PasswordHasher,
        sessionTokenService: SessionTokenService
      ) => new SignUpUseCase(repo, passwordHasher, sessionTokenService),
      inject: [DrizzleUserRepository, PasswordHasher, SessionTokenService],
    },
    {
      provide: RefreshSessionUseCase,
      useFactory: (sessionTokenService: SessionTokenService) =>
        new RefreshSessionUseCase(sessionTokenService),
      inject: [SessionTokenService],
    },
    {
      provide: GetAllUsersUseCase,
      useFactory: (repo: DrizzleUserRepository) => new GetAllUsersUseCase(repo),
      inject: [DrizzleUserRepository],
    },
    {
      provide: PromoteToAdminUseCase,
      useFactory: (repo: DrizzleUserRepository) =>
        new PromoteToAdminUseCase(repo),
      inject: [DrizzleUserRepository],
    },
    {
      provide: UpdateCurrentUserUseCase,
      useFactory: (
        repo: DrizzleUserRepository,
        passwordHasher: PasswordHasher
      ) => new UpdateCurrentUserUseCase(repo, passwordHasher),
      inject: [DrizzleUserRepository, PasswordHasher],
    },
    {
      provide: ChangePasswordUseCase,
      useFactory: (
        repo: DrizzleUserRepository,
        passwordHasher: PasswordHasher
      ) => new ChangePasswordUseCase(repo, passwordHasher),
      inject: [DrizzleUserRepository, PasswordHasher],
    },
  ],
  exports: [ConnectedUserTokenService],
})
export class UsersModule {}
