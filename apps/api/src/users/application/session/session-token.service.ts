import { createHash } from "node:crypto";
import { UnauthorizedException } from "@nestjs/common";
import type { ConnectedUserTokenService } from "../../../auth/connected-user-token.service";
import type { IRefreshTokenRepository } from "../../../auth/refresh-token.repository";
import type { IUserRepository } from "../../domain/user.repository";
import type { UserRole } from "../../domain/user-role";

export interface SessionUser {
  email: string;
  id: string;
  name: string;
  role: UserRole;
}

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
  user: SessionUser;
}

export class SessionTokenService {
  constructor(
    private readonly tokenService: ConnectedUserTokenService,
    private readonly refreshTokenRepository: IRefreshTokenRepository,
    private readonly userRepository: IUserRepository
  ) {}

  async issue(user: SessionUser): Promise<SessionTokens> {
    const refreshToken = this.tokenService.signRefreshToken(user.id);

    await this.refreshTokenRepository.create({
      userId: user.id,
      tokenId: refreshToken.jti,
      tokenHash: this.hashToken(refreshToken.token),
      expiresAt: new Date(refreshToken.exp * 1000),
    });

    return {
      access_token: this.tokenService.signAccessToken({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      }),
      refresh_token: refreshToken.token,
      user,
    };
  }

  async refresh(refreshToken: string): Promise<SessionTokens> {
    const payload = this.tokenService.verifyRefreshToken(refreshToken);
    const tokenHash = this.hashToken(refreshToken);
    const record = await this.refreshTokenRepository.findByTokenHash(tokenHash);

    if (
      !record ||
      record.userId !== payload.sub ||
      record.tokenId !== payload.jti ||
      record.revokedAt ||
      record.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const user = await this.userRepository.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const sessionUser = {
      id: user.id,
      email: user.email.toString(),
      name: user.name.toString(),
      role: user.role,
    };

    await this.refreshTokenRepository.revokeByTokenHash(tokenHash);

    return await this.issue(sessionUser);
  }

  async logout(refreshToken: string): Promise<void> {
    try {
      await this.refreshTokenRepository.revokeByTokenHash(
        this.hashToken(refreshToken)
      );
    } catch {
      // noop — token may already be expired or absent
    }
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
