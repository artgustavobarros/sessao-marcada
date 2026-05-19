import { Module } from "@nestjs/common";
import { AuthGuard } from "./auth.guard";
import { ConnectedUserGuard } from "./connected-user.guard";
import { ConnectedUserTokenService } from "./connected-user-token.service";
import { RolesGuard } from "./roles.guard";

@Module({
  providers: [
    AuthGuard,
    ConnectedUserGuard,
    ConnectedUserTokenService,
    RolesGuard,
  ],
  exports: [
    AuthGuard,
    ConnectedUserGuard,
    ConnectedUserTokenService,
    RolesGuard,
  ],
})
export class AuthModule {}
