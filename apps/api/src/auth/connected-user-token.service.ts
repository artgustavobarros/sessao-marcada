import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { env } from "../env";
import { parseUserRole, type UserRole } from "../users/domain/user-role";

export interface ConnectedUser {
  email: string;
  id: string;
  name: string;
  role: UserRole;
}

interface AccessTokenPayload {
  email: string;
  exp: number;
  iat: number;
  jti: string;
  name: string;
  role: UserRole;
  sub: string;
  type: "access";
}

export interface RefreshTokenPayload {
  exp: number;
  iat: number;
  jti: string;
  sub: string;
  type: "refresh";
}

function base64UrlEncode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function base64UrlDecode<T>(value: string): T {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
}

@Injectable()
export class ConnectedUserTokenService {
  sign(user: ConnectedUser): string {
    return this.signAccessToken(user);
  }

  signAccessToken(user: ConnectedUser): string {
    const now = Math.floor(Date.now() / 1000);

    return this.signJwt(
      {
        type: "access",
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        jti: randomUUID(),
        iat: now,
        exp: now + env.USER_ACCESS_TOKEN_TTL_SECONDS,
      },
      env.USER_ACCESS_TOKEN_SECRET
    );
  }

  signRefreshToken(userId: string): RefreshTokenPayload & { token: string } {
    const now = Math.floor(Date.now() / 1000);
    const payload: RefreshTokenPayload = {
      type: "refresh",
      sub: userId,
      jti: randomUUID(),
      iat: now,
      exp: now + env.USER_REFRESH_TOKEN_TTL_SECONDS,
    };

    return {
      ...payload,
      token: this.signJwt(payload, env.USER_REFRESH_TOKEN_SECRET),
    };
  }

  verify(token: string): ConnectedUser {
    const payload = this.verifyJwt<AccessTokenPayload>(
      token,
      env.USER_ACCESS_TOKEN_SECRET,
      "access"
    );

    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: parseUserRole(payload.role),
    };
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    return this.verifyJwt<RefreshTokenPayload>(
      token,
      env.USER_REFRESH_TOKEN_SECRET,
      "refresh"
    );
  }

  private signJwt(payload: object, secret: string): string {
    const header = base64UrlEncode({ alg: "HS256", typ: "JWT" });
    const body = base64UrlEncode(payload);
    const signature = this.signBody(`${header}.${body}`, secret);

    return `${header}.${body}.${signature}`;
  }

  private verifyJwt<T extends { exp: number; type?: string }>(
    token: string,
    secret: string,
    expectedType: string
  ): T {
    const [header, body, signature, extra] = token.split(".");

    if (
      !(header && body && signature) ||
      extra !== undefined ||
      !this.isValidSignature(`${header}.${body}`, signature, secret)
    ) {
      throw new UnauthorizedException("Invalid user token");
    }

    let decodedHeader: { alg?: string; typ?: string };
    let payload: T;

    try {
      decodedHeader = base64UrlDecode(header);
      payload = base64UrlDecode(body);
    } catch {
      throw new UnauthorizedException("Invalid user token");
    }

    if (decodedHeader.alg !== "HS256" || decodedHeader.typ !== "JWT") {
      throw new UnauthorizedException("Invalid user token");
    }

    if (payload.type !== expectedType) {
      throw new UnauthorizedException("Invalid user token");
    }

    if (payload.exp < Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException("Expired user token");
    }

    return payload;
  }

  private signBody(value: string, secret: string): string {
    return createHmac("sha256", secret).update(value).digest("base64url");
  }

  private isValidSignature(
    value: string,
    signature: string,
    secret: string
  ): boolean {
    const expected = Buffer.from(this.signBody(value, secret));
    const actual = Buffer.from(signature);

    return (
      actual.length === expected.length && timingSafeEqual(actual, expected)
    );
  }
}
