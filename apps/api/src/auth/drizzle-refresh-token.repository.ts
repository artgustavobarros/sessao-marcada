import { eq } from "drizzle-orm";
import type { DrizzleDb } from "../database/database.module";
import { refreshTokens } from "../events/infrastructure/drizzle/event.schema";
import type {
  CreateRefreshTokenInput,
  IRefreshTokenRepository,
  RefreshTokenRecord,
} from "./refresh-token.repository";

export class DrizzleRefreshTokenRepository implements IRefreshTokenRepository {
  constructor(private readonly db: DrizzleDb) {}

  async create(input: CreateRefreshTokenInput): Promise<void> {
    await this.db.insert(refreshTokens).values({
      userId: input.userId,
      tokenId: input.tokenId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const rows = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    return rows[0] ?? null;
  }

  async revokeByTokenHash(tokenHash: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, tokenHash));
  }
}
