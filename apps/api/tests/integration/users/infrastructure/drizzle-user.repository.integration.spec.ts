import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/events/infrastructure/drizzle/event.schema";
import { DrizzleUserRepository } from "@/users/infrastructure/drizzle-user.repository";

const DATABASE_URL = process.env.DATABASE_URL ?? "";

async function createSchema(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.execute(sql`
    DROP TABLE IF EXISTS users CASCADE;
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(120) NOT NULL,
      email varchar(320) NOT NULL,
      password_hash varchar(255) NOT NULL,
      role varchar(20) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT users_email_unique UNIQUE (email)
    )
  `);
}

describe("DrizzleUserRepository (integration)", () => {
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let repo: DrizzleUserRepository;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });
    await createSchema(db);
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE users CASCADE`);
    repo = new DrizzleUserRepository(db as any);
  });

  afterAll(async () => {
    await client.end();
  });

  it("creates and maps a user", async () => {
    const result = await repo.create({
      email: "common@example.com",
      name: "Common User",
      passwordHash: "hash",
      role: "guest",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.user.email.toString()).toBe("common@example.com");
      expect(result.user.name.toString()).toBe("Common User");
      expect(result.user.passwordHash).toBe("hash");
      expect(result.user.role).toBe("guest");
    }
  });

  it("rejects duplicate email", async () => {
    await repo.create({
      email: "common@example.com",
      name: "Common User",
      passwordHash: "hash",
      role: "guest",
    });

    await expect(
      repo.create({
        email: "common@example.com",
        name: "Other User",
        passwordHash: "other-hash",
        role: "admin",
      })
    ).resolves.toEqual({
      success: false,
      reason: "duplicate_email",
    });
  });

  it("finds users by email and id", async () => {
    const created = await repo.create({
      email: "admin@example.com",
      name: "Admin User",
      passwordHash: "hash",
      role: "admin",
    });

    expect(created.success).toBe(true);
    if (!created.success) {
      return;
    }

    await expect(repo.findByEmail("admin@example.com")).resolves.toMatchObject({
      id: created.user.id,
      role: "admin",
    });
    await expect(repo.findById(created.user.id)).resolves.toMatchObject({
      id: created.user.id,
      role: "admin",
    });
  });

  it("updates a user role by id", async () => {
    const created = await repo.create({
      email: "common@example.com",
      name: "Common User",
      passwordHash: "hash",
      role: "guest",
    });

    expect(created.success).toBe(true);
    if (!created.success) {
      return;
    }

    const updated = await repo.updateRoleById(created.user.id, "admin");

    expect(updated).toMatchObject({
      id: created.user.id,
      role: "admin",
    });
    await expect(repo.findById(created.user.id)).resolves.toMatchObject({
      id: created.user.id,
      role: "admin",
    });
  });

  it("updates a user profile by id", async () => {
    const created = await repo.create({
      email: "common@example.com",
      name: "Common User",
      passwordHash: "old-hash",
      role: "guest",
    });

    expect(created.success).toBe(true);
    if (!created.success) {
      return;
    }

    const updated = await repo.updateProfileById(created.user.id, {
      email: "updated@example.com",
      name: "Updated User",
      passwordHash: "new-hash",
    });

    expect(updated).toMatchObject({ success: true });
    if (updated.success) {
      expect(updated.user.email.toString()).toBe("updated@example.com");
      expect(updated.user.name.toString()).toBe("Updated User");
      expect(updated.user.passwordHash).toBe("new-hash");
      expect(updated.user.role).toBe("guest");
    }
  });

  it("rejects duplicate email during profile update", async () => {
    await repo.create({
      email: "taken@example.com",
      name: "Taken User",
      passwordHash: "hash",
      role: "guest",
    });
    const created = await repo.create({
      email: "common@example.com",
      name: "Common User",
      passwordHash: "hash",
      role: "guest",
    });

    expect(created.success).toBe(true);
    if (!created.success) {
      return;
    }

    await expect(
      repo.updateProfileById(created.user.id, { email: "taken@example.com" })
    ).resolves.toEqual({
      success: false,
      reason: "duplicate_email",
    });
    await expect(repo.findById(created.user.id)).resolves.toMatchObject({
      id: created.user.id,
    });
    expect((await repo.findById(created.user.id))?.email.toString()).toBe(
      "common@example.com"
    );
  });

  it("returns not_found when updating a missing or malformed profile id", async () => {
    await expect(
      repo.updateProfileById("not-a-uuid", { name: "User" })
    ).resolves.toEqual({
      success: false,
      reason: "not_found",
    });
    await expect(
      repo.updateProfileById("00000000-0000-0000-0000-000000000000", {
        name: "User",
      })
    ).resolves.toEqual({
      success: false,
      reason: "not_found",
    });
  });

  it("returns null when updating a missing or malformed user id", async () => {
    await expect(
      repo.updateRoleById("not-a-uuid", "admin")
    ).resolves.toBeNull();
    await expect(
      repo.updateRoleById("00000000-0000-0000-0000-000000000000", "admin")
    ).resolves.toBeNull();
  });
});
