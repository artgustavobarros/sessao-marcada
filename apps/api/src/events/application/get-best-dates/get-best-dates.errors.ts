export class GetBestDatesEventNotFoundError extends Error {
  constructor() {
    super("Event not found");
    this.name = "GetBestDatesEventNotFoundError";
  }
}
