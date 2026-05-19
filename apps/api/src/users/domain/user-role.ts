export const USER_ROLES = ["super_admin", "admin", "guest"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export class InvalidUserRoleError extends Error {
  constructor() {
    super("User role must be super_admin, admin, or guest");
    this.name = "InvalidUserRoleError";
  }
}

export function parseUserRole(role: string): UserRole {
  if (role === "super_admin" || role === "admin" || role === "guest") {
    return role;
  }

  throw new InvalidUserRoleError();
}

export function userHasRole(actual: UserRole | undefined, required: UserRole) {
  if (!actual) {
    return false;
  }

  if (actual === required) {
    return true;
  }

  return actual === "super_admin" && required === "admin";
}
