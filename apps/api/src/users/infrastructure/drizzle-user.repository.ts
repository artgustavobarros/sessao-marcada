import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../../database/database.module";
import { users } from "../../events/infrastructure/drizzle/event.schema";
import { User } from "../domain/user.entity";
import type {
  CreateUserInput,
  CreateUserResult,
  IUserRepository,
  UpdateUserProfileInput,
  UpdateUserProfileResult,
} from "../domain/user.repository";
import { UserEmail } from "../domain/user-email.value-object";
import { UserName } from "../domain/user-name.value-object";
import { parseUserRole, type UserRole } from "../domain/user-role";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error && "code" in error && (error as any).code === "23505"
  );
}

@Injectable()
export class DrizzleUserRepository implements IUserRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async create(input: CreateUserInput): Promise<CreateUserResult> {
    try {
      const [row] = await this.db
        .insert(users)
        .values({
          email: input.email,
          name: input.name,
          passwordHash: input.passwordHash,
          role: input.role,
        })
        .returning();

      return { success: true, user: this.toDomain(row) };
    } catch (error) {
      if (
        isUniqueViolation(error) ||
        isUniqueViolation((error as any)?.cause)
      ) {
        return { success: false, reason: "duplicate_email" };
      }

      throw error;
    }
  }

  async findAll(): Promise<User[]> {
    const rows = await this.db.select().from(users);
    return rows.map((row) => this.toDomain(row));
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  async findById(id: string): Promise<User | null> {
    if (!UUID_RE.test(id)) {
      return null;
    }

    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  async updateProfileById(
    id: string,
    input: UpdateUserProfileInput
  ): Promise<UpdateUserProfileResult> {
    if (!UUID_RE.test(id)) {
      return { success: false, reason: "not_found" };
    }

    try {
      const [row] = await this.db
        .update(users)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning();

      if (!row) {
        return { success: false, reason: "not_found" };
      }

      return { success: true, user: this.toDomain(row) };
    } catch (error) {
      if (
        isUniqueViolation(error) ||
        isUniqueViolation((error as any)?.cause)
      ) {
        return { success: false, reason: "duplicate_email" };
      }

      throw error;
    }
  }

  async updateRoleById(id: string, role: UserRole): Promise<User | null> {
    if (!UUID_RE.test(id)) {
      return null;
    }

    const [row] = await this.db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    return row ? this.toDomain(row) : null;
  }

  private toDomain(row: typeof users.$inferSelect): User {
    return new User(
      row.id,
      UserName.create(row.name),
      UserEmail.create(row.email),
      row.passwordHash,
      parseUserRole(row.role)
    );
  }
}
