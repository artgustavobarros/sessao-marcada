import type { IUserRepository } from "../../domain/user.repository";

export interface GetAllUsersResult {
  email: string;
  id: string;
  name: string;
  role: string;
}

export class GetAllUsersUseCase {
  constructor(private readonly userRepository: IUserRepository) {}

  async execute(): Promise<GetAllUsersResult[]> {
    const users = await this.userRepository.findAll();
    return users.map((user) => ({
      id: user.id,
      email: user.email.toString(),
      name: user.name.toString(),
      role: user.role,
    }));
  }
}
