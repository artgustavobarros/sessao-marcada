import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { Reflector } from "@nestjs/core";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { ConnectedUserTokenService } from "./connected-user-token.service";
import { IS_PUBLIC_KEY } from "./public.decorator";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: ConnectedUserTokenService
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      cookies?: Record<string, string | undefined>;
      user?: unknown;
    }>();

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
