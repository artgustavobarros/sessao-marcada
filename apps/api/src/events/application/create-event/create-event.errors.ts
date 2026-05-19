export class ActiveEventExistsError extends Error {
  constructor() {
    super("Another event is still active");
    this.name = "ActiveEventExistsError";
  }
}
