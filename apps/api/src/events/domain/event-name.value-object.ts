export class InvalidEventNameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventNameError";
  }
}

export class EventName {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(raw: unknown): EventName {
    if (raw === null || raw === undefined) {
      throw new InvalidEventNameError("Event name is required");
    }
    if (typeof raw !== "string") {
      throw new InvalidEventNameError("Event name must be a string");
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      throw new InvalidEventNameError("Event name must not be blank");
    }
    if (trimmed.length < 3) {
      throw new InvalidEventNameError(
        "Event name must be at least 3 characters"
      );
    }
    if (trimmed.length > 60) {
      throw new InvalidEventNameError(
        "Event name must be at most 60 characters"
      );
    }
    return new EventName(trimmed);
  }

  toString(): string {
    return this.value;
  }
}
