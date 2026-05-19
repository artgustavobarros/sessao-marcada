export class ArchiveEventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "ArchiveEventNotFoundError";
  }
}

export class EventNotActiveError extends Error {
  constructor() {
    super("Event is not active");
    this.name = "EventNotActiveError";
  }
}
