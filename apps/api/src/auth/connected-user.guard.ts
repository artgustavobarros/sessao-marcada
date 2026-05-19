import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import {
  ConnectedUser,
  ConnectedUserTokenService,
} from "./connected-user-token.service";

export interface RequestWithConnectedUser {
  cookies?: Record<string, string | undefined>;
  headers: Record<string, string | undefined>;
  user?: ConnectedUser;
}

@Injectable()
export class ConnectedUserGuard implements CanActivate {
  constructor(private readonly tokenService: ConnectedUserTokenService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithConnectedUser>();

    const authHeader = request.headers.authorization;
    const token =
      request.cookies?.access_token ??
      (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined);

    if (!token) {
      throw new UnauthorizedException(
        "Missing or invalid Authorization header"
      );
    }

    request.user = this.tokenService.verify(token);

    return true;
  }
}
