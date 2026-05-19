export class InvalidUserPasswordError extends Error {
  constructor() {
    super("Password must contain at least 6 characters");
    this.name = "InvalidUserPasswordError";
  }
}

export class UserPassword {
  private constructor(private readonly value: string) {}

  static create(password: string): UserPassword {
    if (password.length < 6) {
      throw new InvalidUserPasswordError();
    }

    return new UserPassword(password);
  }

  toString(): string {
    return this.value;
  }
}
