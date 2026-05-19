import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { RequestWithConnectedUser } from "./connected-user.guard";

export const ConnectedUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context
      .switchToHttp()
      .getRequest<RequestWithConnectedUser>();
    return request.user;
  }
);
