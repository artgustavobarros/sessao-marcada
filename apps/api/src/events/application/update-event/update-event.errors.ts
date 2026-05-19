export class UpdateEventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "UpdateEventNotFoundError";
  }
}
