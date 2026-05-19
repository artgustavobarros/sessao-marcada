import { UnauthorizedException } from "@nestjs/common";
import type { SessionTokenService } from "../session/session-token.service";
import type { RefreshSessionDto } from "./refresh-session.dto";

export class RefreshSessionUseCase {
  constructor(private readonly sessionTokenService: SessionTokenService) {}

  async execute(dto: RefreshSessionDto) {
    if (!dto.refresh_token) {
      throw new UnauthorizedException("Missing refresh token");
    }

    return await this.sessionTokenService.refresh(dto.refresh_token);
  }
}
