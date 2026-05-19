const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class InvalidUserEmailError extends Error {
  constructor() {
    super("Email is invalid");
    this.name = "InvalidUserEmailError";
  }
}

export class UserEmail {
  private constructor(private readonly value: string) {}

  static create(email: string): UserEmail {
    const normalized = email.trim().toLowerCase();

    if (normalized.length > 320 || !EMAIL_REGEX.test(normalized)) {
      throw new InvalidUserEmailError();
    }

    return new UserEmail(normalized);
  }

  toString(): string {
    return this.value;
  }
}
