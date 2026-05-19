import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { Reflector } from "@nestjs/core";
import { type UserRole, userHasRole } from "../users/domain/user-role";
import type { RequestWithConnectedUser } from "./connected-user.guard";
import { ROLES_KEY } from "./roles.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<RequestWithConnectedUser>();

    if (
      !requiredRoles.some((role) =>
        userHasRole(request.user?.role as UserRole | undefined, role)
      )
    ) {
      throw new ForbiddenException("Insufficient permissions");
    }

    return true;
  }
}
