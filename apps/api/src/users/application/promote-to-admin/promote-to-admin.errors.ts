export class InvalidPromoteToAdminRoleError extends Error {
  constructor() {
    super("Only promotion to admin is allowed");
    this.name = "InvalidPromoteToAdminRoleError";
  }
}

export class PromoteToAdminUserNotFoundError extends Error {
  constructor() {
    super("User not found");
    this.name = "PromoteToAdminUserNotFoundError";
  }
}
