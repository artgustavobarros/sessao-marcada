import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import cookieParser from "cookie-parser";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type {
  Test as SupertestRequest,
  Response as SupertestResponse,
} from "supertest";
import request from "supertest";
import { AppModule } from "@/app.module";
import { ConnectedUserTokenService } from "@/auth/connected-user-token.service";
import * as schema from "@/events/infrastructure/drizzle/event.schema";
import type { UserRole } from "@/users/domain/user-role";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const FUTURE_1H = new Date(Date.now() + 60 * 60 * 1000).toISOString();
const FUTURE_2H = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
const PAST = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();

let userSequence = 0;

function createUserToken(role: UserRole = "guest") {
  userSequence += 1;
  return new ConnectedUserTokenService().sign({
    id: `00000000-0000-0000-0000-${String(userSequence).padStart(12, "0")}`,
    email: `auth-${userSequence}@example.com`,
    name: `Auth ${userSequence}`,
    role,
  });
}

function auth(req: SupertestRequest, role: UserRole = "guest") {
  return req.set("Authorization", `Bearer ${createUserToken(role)}`);
}

function getSetCookies(res: SupertestResponse): string[] {
  const header = res.headers["set-cookie"];
  if (Array.isArray(header)) {
    return header;
  }
  return header ? [header] : [];
}

function getCookie(res: SupertestResponse, name: string): string {
  const cookie = getSetCookies(res).find((item) => item.startsWith(`${name}=`));
  if (!cookie) {
    throw new Error(`Missing ${name} cookie`);
  }
  return cookie;
}

function getCookieValue(res: SupertestResponse, name: string): string {
  return getCookie(res, name)
    .split(";")[0]
    .slice(name.length + 1);
}

function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

function cookieAuth(req: SupertestRequest, token: string) {
  return req.set("Cookie", cookieHeader({ access_token: token }));
}

async function createConnectedUser(
  db: ReturnType<typeof drizzle<typeof schema>>,
  role: UserRole = "guest"
) {
  userSequence += 1;
  const id = `00000000-0000-0000-0000-${String(userSequence).padStart(12, "0")}`;
  const email = `user-${userSequence}@example.com`;

  await db.insert(schema.users).values({
    id,
    email,
    name: `User ${userSequence}`,
    passwordHash: "hash",
    role,
  });

  return {
    email,
    id,
    name: `User ${userSequence}`,
    role,
    token: new ConnectedUserTokenService().sign({
      id,
      email,
      name: `User ${userSequence}`,
      role,
    }),
  };
}

async function createConnectedUserToken(
  db: ReturnType<typeof drizzle<typeof schema>>,
  role: UserRole = "guest"
) {
  const user = await createConnectedUser(db, role);
  return user.token;
}

function connectedAuth(
  db: ReturnType<typeof drizzle<typeof schema>>,
  req: SupertestRequest,
  role: UserRole = "guest"
) {
  return {
    async send(body?: object | string) {
      const token = await createConnectedUserToken(db, role);
      return req.set("Authorization", `Bearer ${token}`).send(body);
    },
  };
}

async function createSchema(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.execute(sql`
    DROP TABLE IF EXISTS event_participant_availabilities;
    DROP TABLE IF EXISTS event_date_time_options;
    DROP TABLE IF EXISTS event_participants;
    DROP TABLE IF EXISTS refresh_tokens;
    DROP TABLE IF EXISTS events;
    DROP TABLE IF EXISTS users;
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(120) NOT NULL,
      email varchar(320) NOT NULL,
      password_hash varchar(255) NOT NULL,
      role varchar(20) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT users_email_unique UNIQUE (email)
    );
    CREATE TABLE events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(60) NOT NULL,
      slug varchar(80) NOT NULL,
      creator_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      start_date timestamptz NOT NULL,
      finish_date timestamptz NOT NULL,
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE event_participants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      name varchar(120) NOT NULL,
      slug varchar(60) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_participants_event_id_slug_unique UNIQUE (event_id, slug)
    );
    CREATE UNIQUE INDEX event_participants_event_id_user_id_unique
      ON event_participants (event_id, user_id)
      WHERE user_id IS NOT NULL;
    CREATE TABLE event_date_time_options (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      option_date date NOT NULL,
      start_hour integer NOT NULL,
      slot_start_at timestamptz NOT NULL,
      slot_end_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_date_time_options_event_id_date_hour_unique UNIQUE (event_id, option_date, start_hour)
    );
    CREATE TABLE refresh_tokens (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_id uuid NOT NULL,
      token_hash varchar(64) NOT NULL,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT refresh_tokens_token_id_unique UNIQUE (token_id),
      CONSTRAINT refresh_tokens_token_hash_unique UNIQUE (token_hash)
    );
    CREATE TABLE event_participant_availabilities (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      participant_id uuid NOT NULL REFERENCES event_participants(id) ON DELETE CASCADE,
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      availability_date date NOT NULL,
      start_hour integer NOT NULL,
      slot_start_at timestamptz NOT NULL,
      slot_end_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_participant_availabilities_participant_id_date_unique UNIQUE (participant_id, availability_date)
    )
  `);
}

async function truncateSchema(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.execute(
    sql`TRUNCATE TABLE event_participant_availabilities, event_date_time_options, event_participants, refresh_tokens, users, events CASCADE`
  );
}

describe("User accounts (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("logs in with email and password", async () => {
    await request(app.getHttpServer()).post("/auth/signup").send({
      email: "common@example.com",
      name: "Common User",
      password: "secret123",
      confirmationPassword: "secret123",
    });

    const res = await request(app.getHttpServer()).post("/auth/login").send({
      email: "COMMON@example.com",
      password: "secret123",
    });

    expect(res.status).toBe(200);
    expect(res.body.access_token).toBeUndefined();
    expect(res.body.refresh_token).toBeUndefined();
    expect(getCookieValue(res, "access_token").split(".")).toHaveLength(3);
    expect(getCookieValue(res, "refresh_token").split(".")).toHaveLength(3);
    expect(getCookie(res, "access_token")).toContain("HttpOnly");
    expect(getCookie(res, "access_token")).toContain("Secure");
    expect(getCookie(res, "access_token")).toContain("SameSite=None");
    expect(getCookie(res, "refresh_token")).toContain("Path=/auth/refresh");
    expect(getCookie(res, "refresh_token")).toContain("HttpOnly");
    expect(res.body.user.email).toBe("common@example.com");
    expect(res.body.user.name).toBe("Common User");
    expect(res.body.user.role).toBe("guest");
  });

  it("signs up with email and password", async () => {
    const res = await request(app.getHttpServer()).post("/auth/signup").send({
      email: "Signup@Example.com",
      name: "Signup User",
      password: "secret123",
      confirmationPassword: "secret123",
      role: "admin",
    });

    expect(res.status).toBe(201);
    expect(res.body.access_token).toBeUndefined();
    expect(res.body.refresh_token).toBeUndefined();
    expect(getCookieValue(res, "access_token").split(".")).toHaveLength(3);
    expect(getCookieValue(res, "refresh_token").split(".")).toHaveLength(3);
    expect(res.body.user.email).toBe("signup@example.com");
    expect(res.body.user.name).toBe("Signup User");
    expect(res.body.user.role).toBe("guest");

    const rows = await db.select().from(schema.users);
    expect(rows[0].role).toBe("guest");
    expect(rows[0].passwordHash).not.toBe("secret123");
  });

  it("refreshes an access token with an approved refresh token", async () => {
    const signup = await request(app.getHttpServer())
      .post("/auth/signup")
      .send({
        email: "refresh@example.com",
        name: "Refresh User",
        password: "secret123",
        confirmationPassword: "secret123",
      });

    const refreshToken = getCookieValue(signup, "refresh_token");
    const res = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set("Cookie", cookieHeader({ refresh_token: refreshToken }));

    expect(res.status).toBe(200);
    expect(res.body.access_token).toBeUndefined();
    expect(res.body.refresh_token).toBeUndefined();
    expect(getCookieValue(res, "access_token").split(".")).toHaveLength(3);
    expect(getCookieValue(res, "refresh_token").split(".")).toHaveLength(3);
    expect(getCookieValue(res, "refresh_token")).not.toBe(refreshToken);
    expect(getCookie(res, "refresh_token")).toContain("Path=/auth/refresh");
    expect(res.body.user.email).toBe("refresh@example.com");
    expect(res.body.user.name).toBe("Refresh User");

    const replay = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set("Cookie", cookieHeader({ refresh_token: refreshToken }));

    expect(replay.status).toBe(401);
  });

  it("clears auth cookies with matching attributes on logout", async () => {
    const signup = await request(app.getHttpServer())
      .post("/auth/signup")
      .send({
        email: "logout@example.com",
        name: "Logout User",
        password: "secret123",
        confirmationPassword: "secret123",
      });

    const res = await request(app.getHttpServer())
      .post("/auth/logout")
      .set(
        "Cookie",
        cookieHeader({
          access_token: getCookieValue(signup, "access_token"),
          refresh_token: getCookieValue(signup, "refresh_token"),
        })
      );

    expect(res.status).toBe(200);
    expect(getCookie(res, "access_token")).toContain("HttpOnly");
    expect(getCookie(res, "access_token")).toContain("Secure");
    expect(getCookie(res, "access_token")).toContain("SameSite=None");
    expect(getCookie(res, "refresh_token")).toContain("Path=/auth/refresh");
    expect(getCookie(res, "refresh_token")).toContain("HttpOnly");
    expect(getCookie(res, "refresh_token")).toContain("Secure");
    expect(getCookie(res, "refresh_token")).toContain("SameSite=None");
  });

  it("rejects missing, malformed, unknown, revoked, and expired refresh tokens", async () => {
    const missing = await request(app.getHttpServer())
      .post("/auth/refresh")
      .send({});
    const malformed = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set("Cookie", cookieHeader({ refresh_token: "invalid-token" }));
    const unknownToken = new ConnectedUserTokenService().signRefreshToken(
      "00000000-0000-0000-0000-000000000999"
    ).token;
    const unknown = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set("Cookie", cookieHeader({ refresh_token: unknownToken }));
    const revokedSignup = await request(app.getHttpServer())
      .post("/auth/signup")
      .send({
        email: "revoked@example.com",
        name: "Revoked User",
        password: "secret123",
        confirmationPassword: "secret123",
      });
    await db
      .update(schema.refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(schema.refreshTokens.userId, revokedSignup.body.user.id));
    const revoked = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set(
        "Cookie",
        cookieHeader({
          refresh_token: getCookieValue(revokedSignup, "refresh_token"),
        })
      );
    const expiredSignup = await request(app.getHttpServer())
      .post("/auth/signup")
      .send({
        email: "expired@example.com",
        name: "Expired User",
        password: "secret123",
        confirmationPassword: "secret123",
      });
    await db
      .update(schema.refreshTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.refreshTokens.userId, expiredSignup.body.user.id));
    const expired = await request(app.getHttpServer())
      .post("/auth/refresh")
      .set(
        "Cookie",
        cookieHeader({
          refresh_token: getCookieValue(expiredSignup, "refresh_token"),
        })
      );

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(revoked.status).toBe(401);
    expect(expired.status).toBe(401);
  });

  it("rejects invalid login credentials", async () => {
    const unknown = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "missing@example.com",
        password: "secret123",
      });

    await request(app.getHttpServer()).post("/auth/signup").send({
      email: "common@example.com",
      name: "Common User",
      password: "secret123",
      confirmationPassword: "secret123",
    });

    const wrongPassword = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "common@example.com",
        password: "wrong-password",
      });

    expect(unknown.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
  });

  it("updates the connected user's profile", async () => {
    await request(app.getHttpServer()).post("/auth/signup").send({
      email: "profile@example.com",
      name: "Profile User",
      password: "secret123",
      confirmationPassword: "secret123",
    });
    const login = await request(app.getHttpServer()).post("/auth/login").send({
      email: "profile@example.com",
      password: "secret123",
    });
    const accessToken = getCookieValue(login, "access_token");

    const currentUser = await request(app.getHttpServer())
      .get("/users/me")
      .set("Cookie", cookieHeader({ access_token: accessToken }));

    expect(currentUser.status).toBe(200);
    expect(currentUser.body.user.email).toBe("profile@example.com");

    const res = await request(app.getHttpServer())
      .patch("/users/me")
      .set("Cookie", cookieHeader({ access_token: accessToken }))
      .send({
        email: "updated-profile@example.com",
        name: "Updated Profile",
        password: "newsecret123",
        role: "super_admin",
      });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: login.body.user.id,
      email: "updated-profile@example.com",
      name: "Updated Profile",
      role: "guest",
    });
    expect(res.body.password).toBeUndefined();
    expect(res.body.passwordHash).toBeUndefined();

    const rows = await db.select().from(schema.users);
    expect(rows[0].email).toBe("updated-profile@example.com");
    expect(rows[0].name).toBe("Updated Profile");
    expect(rows[0].role).toBe("guest");
    expect(rows[0].passwordHash).not.toBe("newsecret123");

    const loginWithNewPassword = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "updated-profile@example.com",
        password: "newsecret123",
      });
    expect(loginWithNewPassword.status).toBe(200);
  });

  it("rejects duplicate email, empty input, and invalid input on profile update", async () => {
    await request(app.getHttpServer()).post("/auth/signup").send({
      email: "taken@example.com",
      name: "Taken User",
      password: "secret123",
      confirmationPassword: "secret123",
    });
    const signup = await request(app.getHttpServer())
      .post("/auth/signup")
      .send({
        email: "profile@example.com",
        name: "Profile User",
        password: "secret123",
        confirmationPassword: "secret123",
      });
    const accessToken = getCookieValue(signup, "access_token");

    const authedPatch = () =>
      request(app.getHttpServer())
        .patch("/users/me")
        .set("Cookie", cookieHeader({ access_token: accessToken }));

    const duplicate = await authedPatch().send({ email: "taken@example.com" });
    const empty = await authedPatch().send({});
    const invalid = await authedPatch().send({ name: "" });

    expect(duplicate.status).toBe(409);
    expect(empty.status).toBe(422);
    expect(invalid.status).toBe(422);

    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, signup.body.user.id));
    expect(rows[0].email).toBe("profile@example.com");
    expect(rows[0].name).toBe("Profile User");
  });

  it("rejects profile update without a valid connected-user token", async () => {
    const missing = await request(app.getHttpServer())
      .patch("/users/me")
      .send({ name: "Updated User" });
    const invalid = await request(app.getHttpServer())
      .patch("/users/me")
      .set("Authorization", "Bearer invalid-token")
      .send({ name: "Updated User" });

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
  });

  it("lets super_admin promote a target user to admin", async () => {
    const superAdmin = await createConnectedUser(db, "super_admin");
    const guest = await createConnectedUser(db, "guest");

    const res = await request(app.getHttpServer())
      .post(`/users/${guest.id}/promote-to-admin`)
      .set("Cookie", cookieHeader({ access_token: superAdmin.token }))
      .send({ role: "admin" });

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(guest.email);
    expect(res.body.role).toBe("admin");

    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, guest.id));
    expect(rows[0].role).toBe("admin");
  });

  it("rejects promotion from admin and guest users", async () => {
    const admin = await createConnectedUser(db, "admin");
    const guest = await createConnectedUser(db, "guest");
    const target = await createConnectedUser(db, "guest");

    const adminRes = await request(app.getHttpServer())
      .post(`/users/${target.id}/promote-to-admin`)
      .set("Cookie", cookieHeader({ access_token: admin.token }))
      .send({ role: "admin" });
    const guestRes = await request(app.getHttpServer())
      .post(`/users/${target.id}/promote-to-admin`)
      .set("Cookie", cookieHeader({ access_token: guest.token }))
      .send({ role: "admin" });

    expect(adminRes.status).toBe(403);
    expect(guestRes.status).toBe(403);

    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, target.id));
    expect(rows[0].role).toBe("guest");
  });

  it("rejects promotion to super_admin", async () => {
    const superAdmin = await createConnectedUser(db, "super_admin");
    const guest = await createConnectedUser(db, "guest");

    const res = await request(app.getHttpServer())
      .post(`/users/${guest.id}/promote-to-admin`)
      .set("Cookie", cookieHeader({ access_token: superAdmin.token }))
      .send({ role: "super_admin" });

    expect(res.status).toBe(422);

    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, guest.id));
    expect(rows[0].role).toBe("guest");
  });

  it("rejects promotion without a valid connected-user token", async () => {
    const guest = await createConnectedUser(db, "guest");
    const missing = await request(app.getHttpServer())
      .post(`/users/${guest.id}/promote-to-admin`)
      .send({ role: "admin" });
    const invalid = await request(app.getHttpServer())
      .post(`/users/${guest.id}/promote-to-admin`)
      .set("Authorization", "Bearer invalid-token")
      .send({ role: "admin" });

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
  });
});

describe("POST /events (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  describe("successful creation", () => {
    it("returns 201 with event data for valid input", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "My Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe("My Event");
      expect(res.body.slug).toBe("my-event");
    });

    it("returns 201 when an admin authenticates with an access cookie", async () => {
      const token = await createConnectedUserToken(db, "admin");

      const res = await cookieAuth(
        request(app.getHttpServer()).post("/events"),
        token
      ).send({
        name: "Cookie Event",
        date_time_options: [{ date: "2099-05-12", startHour: 9 }],
      });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe("Cookie Event");
      expect(res.body.slug).toBe("cookie-event");
    });

    it("returns 201 when a super admin creates an event", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "super_admin"
      ).send({
        name: "Super Admin Event",
        date_time_options: [{ date: "2099-05-12", startHour: 9 }],
      });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe("Super Admin Event");
      expect(res.body.slug).toBe("super-admin-event");
    });

    it("returns explicit non-consecutive date-time options for valid input", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Specific Event",
        date_time_options: [
          { date: "2099-05-14", startHour: 10 },
          { date: "2099-05-12", startHour: 14 },
          { date: "2099-05-12", startHour: 9 },
        ],
      });

      expect(res.status).toBe(201);
      expect(res.body.start_date).toBe("2099-05-12T09:00:00.000Z");
      expect(res.body.finish_date).toBe("2099-05-14T11:00:00.000Z");
      expect(res.body.date_time_options).toEqual([
        expect.objectContaining({ date: "2099-05-12", startHour: 9 }),
        expect.objectContaining({ date: "2099-05-12", startHour: 14 }),
        expect.objectContaining({ date: "2099-05-14", startHour: 10 }),
      ]);
    });

    it("trims event name before returning", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "  Trimmed  ",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe("Trimmed");
      expect(res.body.slug).toBe("trimmed");
    });
  });

  describe("422 — validation errors", () => {
    it("rejects missing name", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects whitespace-only name", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "   ",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects name shorter than 3 chars after trim", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "ab",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects name longer than 60 chars after trim", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "a".repeat(61),
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects missing start_date", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects missing finish_date", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: FUTURE_1H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects invalid calendar date (2026-02-30)", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: "2026-02-30T10:00:00.000Z",
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects start date in the past", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: PAST,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects finish date in the past", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: FUTURE_1H,
        finish_date: PAST,
      });

      expect(res.status).toBe(422);
    });

    it("rejects finish date equal to start date", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_1H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects finish date before start date", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Event",
        start_date: FUTURE_2H,
        finish_date: FUTURE_1H,
      });

      expect(res.status).toBe(422);
    });

    it("rejects duplicate explicit date-time options", async () => {
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Duplicate Options",
        date_time_options: [
          { date: "2099-05-12", startHour: 9 },
          { date: "2099-05-12", startHour: 9 },
        ],
      });

      expect(res.status).toBe(422);
    });

    it("accepts ISO 8601 with non-UTC offset (normalizes to UTC)", async () => {
      const startBRT = new Date(Date.now() + 60 * 60 * 1000)
        .toISOString()
        .replace("Z", "-03:00");
      const finishBRT = new Date(Date.now() + 4 * 60 * 60 * 1000)
        .toISOString()
        .replace("Z", "-03:00");
      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "TZ Event",
        start_date: startBRT,
        finish_date: finishBRT,
      });

      expect(res.status).toBe(201);
    });
  });

  describe("multiple active events", () => {
    it("allows creating another active event", async () => {
      await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "First Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Second Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe("Second Event");
    });

    it("allows creating a new event after archiving a future event", async () => {
      const created = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "First Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      const archiveRes = await auth(
        request(app.getHttpServer()).patch(
          `/events/${created.body.id}/archive`
        ),
        "admin"
      ).send({});

      expect(archiveRes.status).toBe(200);

      const res = await connectedAuth(
        db,
        request(app.getHttpServer()).post("/events"),
        "admin"
      ).send({
        name: "Second Event",
        start_date: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
        finish_date: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
      });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe("Second Event");
    });
  });

  describe("401/403 — auth enforcement", () => {
    it("returns 401 when no JWT is provided", async () => {
      const res = await request(app.getHttpServer()).post("/events").send({
        name: "My Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(401);
    });

    it("returns 403 when the user has guest role", async () => {
      const res = await auth(
        request(app.getHttpServer()).post("/events"),
        "guest"
      ).send({
        name: "My Event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
      });

      expect(res.status).toBe(403);
    });
  });
});

describe("GET /events/:id (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 with event data for existing id", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "My Event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).get(`/events/${created.body.id}`)
    );

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
    expect(res.body.name).toBe("My Event");
    expect(res.body.slug).toBe("my-event");
    expect(res.body.status).toBe("active");
    expect(res.body.participants_count).toBe(0);
  });

  it("returns participants_count for an existing id", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Counted Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });
    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-05", startHour: 17 },
      ],
    });

    const res = await auth(
      request(app.getHttpServer()).get(`/events/${created.body.id}`)
    );

    expect(res.status).toBe(200);
    expect(res.body.participants_count).toBe(1);
  });

  it("returns 404 for unknown id", async () => {
    const res = await auth(
      request(app.getHttpServer()).get(
        "/events/00000000-0000-0000-0000-000000000000"
      )
    );
    expect(res.status).toBe(404);
  });

  it("returns 404 for malformed id", async () => {
    const res = await auth(
      request(app.getHttpServer()).get("/events/not-a-uuid")
    );
    expect(res.status).toBe(404);
  });
});

describe("GET /events (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 and creator-scoped events when events exist", async () => {
    const creator = await createConnectedUser(db, "admin");
    const otherCreator = await createConnectedUser(db, "admin");

    await db.execute(sql`
      INSERT INTO events (id, name, slug, creator_user_id, start_date, finish_date, created_at)
      VALUES
        ('00000000-0000-0000-0000-000000000010', 'Past Event', 'past-event', ${creator.id}, NOW() - interval '4 hours', NOW() - interval '3 hours', NOW() - interval '5 hours'),
        ('00000000-0000-0000-0000-000000000011', 'Active Event', 'active-event', ${creator.id}, NOW() + interval '1 hour', NOW() + interval '2 hours', NOW() - interval '1 hour'),
        ('00000000-0000-0000-0000-000000000012', 'Other Event', 'other-event', ${otherCreator.id}, NOW() + interval '3 hours', NOW() + interval '4 hours', NOW())
    `);

    const res = await request(app.getHttpServer())
      .get("/events")
      .set("Authorization", `Bearer ${creator.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.map((event: { slug: string }) => event.slug)).toEqual([
      "active-event",
      "past-event",
    ]);
    expect(res.body.map((event: { status: string }) => event.status)).toEqual([
      "active",
      "finished",
    ]);
    expect(
      res.body.map(
        (event: { participants_count: number }) => event.participants_count
      )
    ).toEqual([0, 0]);
  });

  it("returns participants_count for each listed event", async () => {
    const creator = await createConnectedUser(db, "admin");

    await db.execute(sql`
      INSERT INTO events (id, name, slug, creator_user_id, start_date, finish_date, created_at)
      VALUES
        ('00000000-0000-0000-0000-000000000014', 'First Event', 'first-event', ${creator.id}, '2099-05-03T04:00:00.000Z', '2099-05-05T18:00:00.000Z', NOW() - interval '2 hours'),
        ('00000000-0000-0000-0000-000000000015', 'Second Event', 'second-event', ${creator.id}, '2099-05-06T04:00:00.000Z', '2099-05-08T18:00:00.000Z', NOW() - interval '1 hour')
    `);
    await db.execute(sql`
      INSERT INTO event_participants (id, event_id, name, slug)
      VALUES
        ('00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000014', 'Arthur Silva', 'arthur-silva'),
        ('00000000-0000-0000-0000-000000000017', '00000000-0000-0000-0000-000000000014', 'Bruna Silva', 'bruna-silva')
    `);
    await db.execute(sql`
      INSERT INTO event_participant_availabilities
        (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at)
      VALUES
        ('00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000014', '2099-05-03', 4, '2099-05-03T04:00:00.000Z', '2099-05-03T05:00:00.000Z'),
        ('00000000-0000-0000-0000-000000000016', '00000000-0000-0000-0000-000000000014', '2099-05-04', 4, '2099-05-04T04:00:00.000Z', '2099-05-04T05:00:00.000Z'),
        ('00000000-0000-0000-0000-000000000017', '00000000-0000-0000-0000-000000000014', '2099-05-03', 4, '2099-05-03T04:00:00.000Z', '2099-05-03T05:00:00.000Z')
    `);

    const res = await request(app.getHttpServer())
      .get("/events")
      .set("Authorization", `Bearer ${creator.token}`);

    expect(res.status).toBe(200);
    expect(
      res.body.map((event: { slug: string; participants_count: number }) => [
        event.slug,
        event.participants_count,
      ])
    ).toEqual([
      ["second-event", 0],
      ["first-event", 2],
    ]);
  });

  it("returns both past and active events", async () => {
    const creator = await createConnectedUser(db, "admin");

    await db.execute(sql`
      INSERT INTO events (id, name, slug, creator_user_id, start_date, finish_date, created_at)
      VALUES
        ('00000000-0000-0000-0000-000000000012', 'Older Event', 'older-event', ${creator.id}, NOW() - interval '2 days', NOW() - interval '1 day', NOW() - interval '2 days'),
        ('00000000-0000-0000-0000-000000000013', 'Current Event', 'current-event', ${creator.id}, NOW() + interval '2 hours', NOW() + interval '3 hours', NOW() - interval '30 minutes')
    `);

    const res = await request(app.getHttpServer())
      .get("/events")
      .set("Authorization", `Bearer ${creator.token}`);

    expect(res.status).toBe(200);
    expect(res.body.map((event: { name: string }) => event.name)).toEqual([
      "Current Event",
      "Older Event",
    ]);
  });

  it("returns an empty array when the creator has no events", async () => {
    const creator = await createConnectedUser(db, "admin");

    const res = await request(app.getHttpServer())
      .get("/events")
      .set("Authorization", `Bearer ${creator.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 401 when no JWT is provided", async () => {
    const res = await request(app.getHttpServer()).get("/events");

    expect(res.status).toBe(401);
  });
});

describe("GET /events/slug/:slug (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 with event data for existing slug", async () => {
    await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "My Cool Event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).get("/events/slug/my-cool-event")
    );

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("My Cool Event");
    expect(res.body.slug).toBe("my-cool-event");
    expect(res.body.status).toBe("active");
    expect(res.body.participants_count).toBe(0);
  });

  it("returns participants_count for an existing slug", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Slug Count Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });
    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    const res = await auth(
      request(app.getHttpServer()).get(`/events/slug/${created.body.slug}`)
    );

    expect(res.status).toBe(200);
    expect(res.body.participants_count).toBe(1);
  });

  it("returns 404 for unknown slug", async () => {
    const res = await auth(
      request(app.getHttpServer()).get("/events/slug/does-not-exist")
    );
    expect(res.status).toBe(404);
  });

  it("returns archived status for archived future events", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000022', 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
    `);

    const res = await auth(
      request(app.getHttpServer()).get("/events/slug/archived-event")
    );

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("archived");
  });
});

describe("POST /events/:slug/invite (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 201 and persists the participant invite for an active event", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-05", startHour: 17 },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Arthur Silva");
    expect(res.body.slug).toBe("arthur-silva");
    expect(res.body.availabilities).toHaveLength(2);

    const participants = await db
      .select()
      .from(schema.eventParticipants)
      .where(eq(schema.eventParticipants.eventId, created.body.id));

    expect(participants).toHaveLength(1);
    expect(participants[0].userId).not.toBeNull();
  });

  it("returns 401 when connected-user token is missing", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .send({
        name: "Arthur Silva",
        availabilities: [{ date: "2099-05-03", startHour: 4 }],
      });

    expect(res.status).toBe(401);
  });

  it("returns 403 when an admin user selects availability", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`),
      "admin"
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    expect(res.status).toBe(403);
  });

  it("lets a connected user change only their own selected dates", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });
    const userToken = await createConnectedUserToken(db);
    const otherUserToken = await createConnectedUserToken(db);

    await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Arthur Silva",
        availabilities: [{ date: "2099-05-03", startHour: 4 }],
      });

    await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${otherUserToken}`)
      .send({
        name: "Bruna Silva",
        availabilities: [{ date: "2099-05-05", startHour: 17 }],
      });

    const res = await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Arthur Changed",
        availabilities: [{ date: "2099-05-04", startHour: 10 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe("Arthur Silva");
    expect(res.body.availabilities).toEqual([
      expect.objectContaining({ date: "2099-05-04", start_hour: 10 }),
    ]);

    const rows = await db.execute(sql`
      SELECT p.name, a.availability_date, a.start_hour
      FROM event_participants p
      JOIN event_participant_availabilities a ON a.participant_id = p.id
      WHERE p.event_id = ${created.body.id}
      ORDER BY p.name
    `);

    expect(rows).toEqual([
      {
        name: "Arthur Silva",
        availability_date: "2099-05-04",
        start_hour: 10,
      },
      {
        name: "Bruna Silva",
        availability_date: "2099-05-05",
        start_hour: 17,
      },
    ]);
  });

  it("lets a guest update only their own invite by participant id", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      date_time_options: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-04", startHour: 10 },
        { date: "2099-05-05", startHour: 17 },
      ],
    });
    const userToken = await createConnectedUserToken(db);
    const otherUserToken = await createConnectedUserToken(db);

    const accepted = await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Arthur Silva",
        availabilities: [{ date: "2099-05-03", startHour: 4 }],
      });

    await request(app.getHttpServer())
      .post(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${otherUserToken}`)
      .send({
        name: "Bruna Silva",
        availabilities: [{ date: "2099-05-05", startHour: 17 }],
      });

    const ownUpdate = await request(app.getHttpServer())
      .put(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        participantId: accepted.body.id,
        availabilities: [{ date: "2099-05-04", startHour: 10 }],
      });
    const crossUserUpdate = await request(app.getHttpServer())
      .put(`/events/${created.body.slug}/invite`)
      .set("Authorization", `Bearer ${otherUserToken}`)
      .send({
        participantId: accepted.body.id,
        availabilities: [{ date: "2099-05-05", startHour: 17 }],
      });

    expect(ownUpdate.status).toBe(200);
    expect(crossUserUpdate.status).toBe(403);

    const rows = await db.execute(sql`
      SELECT a.availability_date, a.start_hour
      FROM event_participant_availabilities a
      WHERE a.participant_id = ${accepted.body.id}
    `);
    expect(rows).toEqual([{ availability_date: "2099-05-04", start_hour: 10 }]);
  });

  it("returns 404 when the event does not exist", async () => {
    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events/does-not-exist/invite")
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    expect(res.status).toBe(404);
  });

  it("returns 409 when the event is archived", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000050', 'Archived Event', 'archived-event', '2099-05-03T04:00:00.000Z', '2099-05-05T18:00:00.000Z', NOW())
    `);

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events/archived-event/invite")
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    expect(res.status).toBe(409);
  });

  it("returns 422 for a falsy or slug-invalid name", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "!!!",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    expect(res.status).toBe(422);
  });

  it("returns 409 for a duplicate participant name in the same event", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-03", startHour: 4 }],
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-04", startHour: 10 }],
    });

    expect(res.status).toBe(409);
  });

  it("returns 422 for dates outside the event range", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-02", startHour: 4 }],
    });

    expect(res.status).toBe(422);
  });

  it("returns 422 for an unconfigured middle date on explicit events", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      date_time_options: [
        { date: "2099-05-12", startHour: 9 },
        { date: "2099-05-14", startHour: 10 },
      ],
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-13", startHour: 9 }],
    });

    expect(res.status).toBe(422);
  });

  it("returns 422 for an unconfigured hour on explicit events", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      date_time_options: [{ date: "2099-05-12", startHour: 9 }],
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-12", startHour: 10 }],
    });

    expect(res.status).toBe(422);
  });

  it("returns 422 when more than one hour is selected for the same date", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [
        { date: "2099-05-03", startHour: 4 },
        { date: "2099-05-03", startHour: 5 },
      ],
    });

    expect(res.status).toBe(422);
  });

  it("returns 422 for an hour outside the valid day window", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Invite Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Arthur Silva",
      availabilities: [{ date: "2099-05-05", startHour: 18 }],
    });

    expect(res.status).toBe(422);
  });
});

describe("PATCH /events/:id/archive (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 and archives an active event as admin", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Archive Me",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).patch(`/events/${created.body.id}/archive`),
      "admin"
    ).send({});

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);

    const rows = await db
      .select({ archivedAt: schema.events.archivedAt })
      .from(schema.events)
      .where(eq(schema.events.id, created.body.id));

    expect(rows[0]?.archivedAt).not.toBeNull();
  });

  it("returns 200 and archives an active event as super admin", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Archive Me",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).patch(`/events/${created.body.id}/archive`),
      "super_admin"
    ).send({});

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
  });

  it("returns 401 when no JWT is provided", async () => {
    const res = await request(app.getHttpServer()).patch(
      "/events/00000000-0000-0000-0000-000000000000/archive"
    );

    expect(res.status).toBe(401);
  });

  it("returns 403 when the user has guest role", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Archive Me",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).patch(`/events/${created.body.id}/archive`),
      "guest"
    ).send({});

    expect(res.status).toBe(403);
  });

  it("returns 404 when the event does not exist", async () => {
    const res = await auth(
      request(app.getHttpServer()).patch(
        "/events/00000000-0000-0000-0000-000000000000/archive"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(404);
  });

  it("returns 409 when the event is already finished", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date)
      VALUES ('00000000-0000-0000-0000-000000000020', 'Past Event', 'past-event', NOW() - interval '4 hours', NOW() - interval '3 hours')
    `);

    const res = await auth(
      request(app.getHttpServer()).patch(
        "/events/00000000-0000-0000-0000-000000000020/archive"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(409);
  });

  it("returns 409 when the event is already archived", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000021', 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
    `);

    const res = await auth(
      request(app.getHttpServer()).patch(
        "/events/00000000-0000-0000-0000-000000000021/archive"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(409);
  });
});

describe("PUT /events/:id (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 and updates an event as admin", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Original Event",
      date_time_options: [{ date: "2099-05-12", startHour: 9 }],
    });

    const res = await auth(
      request(app.getHttpServer()).put(`/events/${created.body.id}`),
      "admin"
    ).send({
      name: "Updated Event",
      date_time_options: [{ date: "2099-05-13", startHour: 14 }],
    });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
    expect(res.body.name).toBe("Updated Event");
    expect(res.body.slug).toBe("updated-event");
    expect(res.body.date_time_options).toEqual([
      expect.objectContaining({ date: "2099-05-13", startHour: 14 }),
    ]);
  });

  it("returns 200 and updates an event as super admin", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Original Event",
      date_time_options: [{ date: "2099-05-12", startHour: 9 }],
    });

    const res = await auth(
      request(app.getHttpServer()).put(`/events/${created.body.id}`),
      "super_admin"
    ).send({
      name: "Super Updated Event",
      date_time_options: [{ date: "2099-05-14", startHour: 10 }],
    });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Super Updated Event");
  });

  it("returns 403 when a guest edits an event", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Original Event",
      date_time_options: [{ date: "2099-05-12", startHour: 9 }],
    });

    const res = await auth(
      request(app.getHttpServer()).put(`/events/${created.body.id}`),
      "guest"
    ).send({
      name: "Guest Updated Event",
      date_time_options: [{ date: "2099-05-14", startHour: 10 }],
    });

    expect(res.status).toBe(403);
  });
});

describe("DELETE /events/:id (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 200 and deletes an archived event as admin", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000030', 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
    `);

    const res = await auth(
      request(app.getHttpServer()).delete(
        "/events/00000000-0000-0000-0000-000000000030"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(200);
    expect(res.body.id).toBe("00000000-0000-0000-0000-000000000030");

    const rows = await db
      .select({ id: schema.events.id })
      .from(schema.events)
      .where(eq(schema.events.id, "00000000-0000-0000-0000-000000000030"));

    expect(rows).toHaveLength(0);
  });

  it("returns 200 and deletes an archived event as super admin", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000130', 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
    `);

    const res = await auth(
      request(app.getHttpServer()).delete(
        "/events/00000000-0000-0000-0000-000000000130"
      ),
      "super_admin"
    ).send({});

    expect(res.status).toBe(200);
    expect(res.body.id).toBe("00000000-0000-0000-0000-000000000130");
  });

  it("returns 401 when the bearer token is missing", async () => {
    const res = await request(app.getHttpServer()).delete(
      "/events/00000000-0000-0000-0000-000000000030"
    );

    expect(res.status).toBe(401);
  });

  it("returns 403 when the user has guest role", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
      VALUES ('00000000-0000-0000-0000-000000000032', 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
    `);

    const res = await auth(
      request(app.getHttpServer()).delete(
        "/events/00000000-0000-0000-0000-000000000032"
      ),
      "guest"
    ).send({});

    expect(res.status).toBe(403);
  });

  it("returns 404 when the event does not exist", async () => {
    const res = await auth(
      request(app.getHttpServer()).delete(
        "/events/00000000-0000-0000-0000-000000000033"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(404);
  });

  it("returns 409 when the event is active", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Delete Me",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });

    const res = await auth(
      request(app.getHttpServer()).delete(`/events/${created.body.id}`),
      "admin"
    ).send({});

    expect(res.status).toBe(409);
  });

  it("returns 409 when the event is finished but not archived", async () => {
    await db.execute(sql`
      INSERT INTO events (id, name, slug, start_date, finish_date)
      VALUES ('00000000-0000-0000-0000-000000000034', 'Past Event', 'past-event', NOW() - interval '4 hours', NOW() - interval '3 hours')
    `);

    const res = await auth(
      request(app.getHttpServer()).delete(
        "/events/00000000-0000-0000-0000-000000000034"
      ),
      "admin"
    ).send({});

    expect(res.status).toBe(409);
  });
});

describe("GET /events/:slug/best-dates (e2e)", () => {
  let app: INestApplication;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });

    await createSchema(db);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  beforeEach(async () => {
    await truncateSchema(db);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await client.end();
  });

  it("returns 404 when the event does not exist", async () => {
    const res = await auth(
      request(app.getHttpServer()).get("/events/does-not-exist/best-dates")
    );
    expect(res.status).toBe(404);
  });

  it("returns 200 with empty array when event has no participants", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Best Dates Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    const res = await auth(
      request(app.getHttpServer()).get(
        `/events/${created.body.slug}/best-dates`
      )
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns 200 with perfect_match when all participants chose the same date and hour", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Best Dates Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-05T18:00:00.000Z",
    });

    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Alice",
      availabilities: [{ date: "2099-05-03", startHour: 10 }],
    });

    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Bob",
      availabilities: [{ date: "2099-05-03", startHour: 10 }],
    });

    const res = await auth(
      request(app.getHttpServer()).get(
        `/events/${created.body.slug}/best-dates`
      )
    );

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0].tier).toBe("perfect_match");
    expect(res.body[0].date).toBe("2099-05-03");
    expect(res.body[0].startHour).toBe(10);
  });

  it("returns all ranked candidates", async () => {
    const created = await connectedAuth(
      db,
      request(app.getHttpServer()).post("/events"),
      "admin"
    ).send({
      name: "Best Dates Event",
      start_date: "2099-05-03T04:00:00.000Z",
      finish_date: "2099-05-07T18:00:00.000Z",
    });

    await connectedAuth(
      db,
      request(app.getHttpServer()).post(`/events/${created.body.slug}/invite`)
    ).send({
      name: "Alice",
      availabilities: [
        { date: "2099-05-03", startHour: 10 },
        { date: "2099-05-04", startHour: 10 },
        { date: "2099-05-05", startHour: 10 },
        { date: "2099-05-06", startHour: 10 },
      ],
    });

    const res = await auth(
      request(app.getHttpServer()).get(
        `/events/${created.body.slug}/best-dates`
      )
    );

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(4);
    expect(
      res.body.map((candidate: { date: string }) => candidate.date)
    ).toEqual(["2099-05-03", "2099-05-04", "2099-05-05", "2099-05-06"]);
  });
});
