export class DuplicateUpdateUserEmailError extends Error {
  constructor() {
    super("Email already exists");
    this.name = "DuplicateUpdateUserEmailError";
  }
}

export class UpdateCurrentUserNotFoundError extends Error {
  constructor() {
    super("User not found");
    this.name = "UpdateCurrentUserNotFoundError";
  }
}
