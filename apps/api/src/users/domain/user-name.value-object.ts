export class InvalidUserNameError extends Error {
  constructor() {
    super("Name must contain between 1 and 120 characters");
    this.name = "InvalidUserNameError";
  }
}

export class UserName {
  private constructor(private readonly value: string) {}

  static create(name: string): UserName {
    const normalized = name.trim();

    if (normalized.length < 1 || normalized.length > 120) {
      throw new InvalidUserNameError();
    }

    return new UserName(normalized);
  }

  static fromEmailLocalPart(email: string): UserName {
    return UserName.create(email.split("@")[0] || "User");
  }

  toString(): string {
    return this.value;
  }
}
