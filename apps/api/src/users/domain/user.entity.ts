import type { UserEmail } from "./user-email.value-object";
import type { UserName } from "./user-name.value-object";
import type { UserRole } from "./user-role";

export class User {
  constructor(
    readonly id: string,
    readonly name: UserName,
    readonly email: UserEmail,
    readonly passwordHash: string,
    readonly role: UserRole
  ) {}
}
