export class InvalidLoginCredentialsError extends Error {
  constructor() {
    super("Invalid email or password");
    this.name = "InvalidLoginCredentialsError";
  }
}
