import { slugify } from "./slugify";

export class InvalidEventParticipantNameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventParticipantNameError";
  }
}

export class EventParticipantName {
  private constructor(
    private readonly displayValue: string,
    private readonly slugValue: string
  ) {}

  static create(raw: unknown): EventParticipantName {
    if (raw === null || raw === undefined) {
      throw new InvalidEventParticipantNameError(
        "Participant name is required"
      );
    }
    if (typeof raw !== "string") {
      throw new InvalidEventParticipantNameError(
        "Participant name must be a string"
      );
    }

    const trimmed = raw.trim();

    if (trimmed.length === 0) {
      throw new InvalidEventParticipantNameError(
        "Participant name must not be blank"
      );
    }

    const slug = slugify(trimmed);

    if (slug.length === 0) {
      throw new InvalidEventParticipantNameError(
        "Participant name is invalid after slugification"
      );
    }

    if (slug.length < 3) {
      throw new InvalidEventParticipantNameError(
        "Participant name slug must be at least 3 characters"
      );
    }

    if (slug.length > 60) {
      throw new InvalidEventParticipantNameError(
        "Participant name slug must be at most 60 characters"
      );
    }

    return new EventParticipantName(trimmed, slug);
  }

  toSlug(): string {
    return this.slugValue;
  }

  toString(): string {
    return this.displayValue;
  }
}
