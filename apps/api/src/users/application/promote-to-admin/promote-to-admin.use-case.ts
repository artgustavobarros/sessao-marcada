import type { IUserRepository } from "../../domain/user.repository";
import type { PromoteToAdminDto } from "./promote-to-admin.dto";
import {
  InvalidPromoteToAdminRoleError,
  PromoteToAdminUserNotFoundError,
} from "./promote-to-admin.errors";

export interface PromoteToAdminResult {
  email: string;
  id: string;
  name: string;
  role: string;
}

export class PromoteToAdminUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(
    targetUserId: string,
    dto: PromoteToAdminDto
  ): Promise<PromoteToAdminResult> {
    if (dto.role !== "admin") {
      throw new InvalidPromoteToAdminRoleError();
    }

    const user = await this.userRepository.updateRoleById(
      targetUserId,
      "admin"
    );

    if (!user) {
      throw new PromoteToAdminUserNotFoundError();
    }

    return {
      id: user.id,
      email: user.email.toString(),
      name: user.name.toString(),
      role: user.role,
    };
  }
}
