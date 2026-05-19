import type { User } from "./user.entity";
import type { UserRole } from "./user-role";

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
}

export type CreateUserResult =
  | { success: true; user: User }
  | { success: false; reason: "duplicate_email" };

export interface UpdateUserProfileInput {
  email?: string;
  name?: string;
  passwordHash?: string;
}

export type UpdateUserProfileResult =
  | { success: true; user: User }
  | { success: false; reason: "duplicate_email" | "not_found" };

export interface IUserRepository {
  create(input: CreateUserInput): Promise<CreateUserResult>;
  findAll(): Promise<User[]>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  updateProfileById(
    id: string,
    input: UpdateUserProfileInput
  ): Promise<UpdateUserProfileResult>;
  updateRoleById(id: string, role: UserRole): Promise<User | null>;
}

export const USER_REPOSITORY = Symbol("IUserRepository");
