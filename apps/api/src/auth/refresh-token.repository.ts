export interface CreateRefreshTokenInput {
  expiresAt: Date;
  tokenHash: string;
  tokenId: string;
  userId: string;
}

export interface RefreshTokenRecord {
  expiresAt: Date;
  revokedAt: Date | null;
  tokenHash: string;
  tokenId: string;
  userId: string;
}

export interface IRefreshTokenRepository {
  create(input: CreateRefreshTokenInput): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revokeByTokenHash(tokenHash: string): Promise<void>;
}

export const REFRESH_TOKEN_REPOSITORY = Symbol("IRefreshTokenRepository");
