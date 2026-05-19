export class DeleteEventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "DeleteEventNotFoundError";
  }
}

export class EventNotArchivedError extends Error {
  constructor() {
    super("Event is not archived");
    this.name = "EventNotArchivedError";
  }
}
