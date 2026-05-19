export class WrongCurrentPasswordError extends Error {
  constructor() {
    super("Current password is incorrect");
    this.name = "WrongCurrentPasswordError";
  }
}

export class ChangePasswordUserNotFoundError extends Error {
  constructor() {
    super("User not found");
    this.name = "ChangePasswordUserNotFoundError";
  }
}
