import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UnprocessableEntityException,
  UseGuards,
} from "@nestjs/common";
import type { CookieOptions, Request, Response } from "express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { ConnectedUser } from "../../auth/connected-user.decorator";
import { ConnectedUserGuard } from "../../auth/connected-user.guard";
import type { ConnectedUser as ConnectedUserContext } from "../../auth/connected-user-token.service";
import { Public } from "../../auth/public.decorator";
import { Roles } from "../../auth/roles.decorator";
import { RolesGuard } from "../../auth/roles.guard";
import { env } from "../../env";
import { ZodValidationPipe } from "../../events/presentation/zod-validation.pipe";
import { type LoginDto, LoginSchema } from "../application/login/login.dto";
import { InvalidLoginCredentialsError } from "../application/login/login.errors";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { LoginUseCase } from "../application/login/login.use-case";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { GetAllUsersUseCase } from "../application/get-all-users/get-all-users.use-case";
import {
  type PromoteToAdminDto,
  PromoteToAdminSchema,
} from "../application/promote-to-admin/promote-to-admin.dto";
import {
  InvalidPromoteToAdminRoleError,
  PromoteToAdminUserNotFoundError,
} from "../application/promote-to-admin/promote-to-admin.errors";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { PromoteToAdminUseCase } from "../application/promote-to-admin/promote-to-admin.use-case";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { RefreshSessionUseCase } from "../application/refresh-session/refresh-session.use-case";
import {
  type SignUpDto,
  SignUpSchema,
} from "../application/signup/signup.dto";
import { DuplicateUserEmailError } from "../application/signup/signup.errors";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { SignUpUseCase } from "../application/signup/signup.use-case";
import { InvalidUserEmailError } from "../domain/user-email.value-object";
import { InvalidUserNameError } from "../domain/user-name.value-object";
import { InvalidUserPasswordError } from "../domain/user-password.value-object";
import {
  type UpdateCurrentUserDto,
  UpdateCurrentUserSchema,
} from "../application/update-current-user/update-current-user.dto";
import {
  DuplicateUpdateUserEmailError,
  UpdateCurrentUserNotFoundError,
} from "../application/update-current-user/update-current-user.errors";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { UpdateCurrentUserUseCase } from "../application/update-current-user/update-current-user.use-case";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { SessionTokenService } from "../application/session/session-token.service";
import {
  type ChangePasswordDto,
  ChangePasswordSchema,
} from "../application/change-password/change-password.dto";
import {
  ChangePasswordUserNotFoundError,
  WrongCurrentPasswordError,
} from "../application/change-password/change-password.errors";
// biome-ignore lint/style/useImportType: Nest DI needs runtime metadata.
import { ChangePasswordUseCase } from "../application/change-password/change-password.use-case";

const userResponseSchema = {
  type: "object",
  required: ["id", "name", "email", "role"],
  properties: {
    id: { type: "string", format: "uuid" },
    name: { type: "string", minLength: 1, maxLength: 120 },
    email: { type: "string", format: "email" },
    role: { type: "string", enum: ["super_admin", "admin", "guest"] },
  },
};

const sessionResponseSchema = {
  type: "object",
  required: ["user"],
  properties: {
    user: userResponseSchema,
  },
};

const AUTH_COOKIE_OPTIONS = {
  accessToken: {
    httpOnly: true,
    sameSite: "none",
    secure: true,
  } satisfies CookieOptions,
  refreshToken: {
    httpOnly: true,
    path: "/auth/refresh",
    sameSite: "none",
    secure: true,
  } satisfies CookieOptions,
};

@ApiTags("users")
@Controller()
export class UsersController {
  constructor(
    private readonly loginUseCase: LoginUseCase,
    private readonly getAllUsersUseCase: GetAllUsersUseCase,
    private readonly promoteToAdminUseCase: PromoteToAdminUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly signUpUseCase: SignUpUseCase,
    private readonly updateCurrentUserUseCase: UpdateCurrentUserUseCase,
    private readonly sessionTokenService: SessionTokenService,
    private readonly changePasswordUseCase: ChangePasswordUseCase
  ) {}

  private setAuthCookies(
    res: Response,
    tokens: { access_token: string; refresh_token: string }
  ): void {
    res.cookie("access_token", tokens.access_token, {
      ...AUTH_COOKIE_OPTIONS.accessToken,
      maxAge: env.USER_ACCESS_TOKEN_TTL_SECONDS * 1000,
    });
    res.cookie("refresh_token", tokens.refresh_token, {
      ...AUTH_COOKIE_OPTIONS.refreshToken,
      maxAge: env.USER_REFRESH_TOKEN_TTL_SECONDS * 1000,
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie("access_token", AUTH_COOKIE_OPTIONS.accessToken);
    res.clearCookie("refresh_token", AUTH_COOKIE_OPTIONS.refreshToken);
  }

  @Patch("users/me")
  @Public()
  @UseGuards(ConnectedUserGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update current user profile" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        email: { type: "string", format: "email", example: "user@example.com" },
        name: { type: "string", minLength: 1, maxLength: 120, example: "User" },
        password: { type: "string", minLength: 6, example: "secret" },
      },
      minProperties: 1,
    },
  })
  @ApiResponse({
    status: 200,
    description: "Current user profile updated",
    schema: userResponseSchema,
  })
  @ApiResponse({
    status: 401,
    description: "Missing or invalid connected-user token",
  })
  @ApiResponse({ status: 404, description: "User not found" })
  @ApiResponse({ status: 409, description: "Email already exists" })
  @ApiResponse({ status: 422, description: "Invalid profile input" })
  async updateCurrentUser(
    @Body(new ZodValidationPipe(UpdateCurrentUserSchema))
    dto: UpdateCurrentUserDto,
    @ConnectedUser() user: ConnectedUserContext
  ) {
    try {
      return await this.updateCurrentUserUseCase.execute(user.id, dto);
    } catch (err) {
      if (err instanceof DuplicateUpdateUserEmailError) {
        throw new ConflictException(err.message);
      }
      if (err instanceof UpdateCurrentUserNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (
        err instanceof InvalidUserEmailError ||
        err instanceof InvalidUserNameError ||
        err instanceof InvalidUserPasswordError
      ) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Get("users")
  @UseGuards(RolesGuard)
  @Roles("super_admin")
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "List all users (super_admin only)" })
  @ApiResponse({
    status: 200,
    description: "All users",
    schema: { type: "array", items: userResponseSchema },
  })
  @ApiResponse({ status: 401, description: "Missing or invalid token" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async getAllUsers() {
    return this.getAllUsersUseCase.execute();
  }

  @Post("users/:id/promote-to-admin")
  @UseGuards(RolesGuard)
  @Roles("super_admin")
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Promote a user to admin" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["role"],
      properties: {
        role: { type: "string", enum: ["admin"], example: "admin" },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: "User promoted to admin",
    schema: userResponseSchema,
  })
  @ApiResponse({
    status: 401,
    description: "Missing or invalid connected-user token",
  })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "User not found" })
  @ApiResponse({ status: 422, description: "Invalid promotion input" })
  async promoteToAdmin(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(PromoteToAdminSchema)) dto: PromoteToAdminDto,
  ) {
    try {
      return await this.promoteToAdminUseCase.execute(id, dto);
    } catch (err) {
      if (err instanceof InvalidPromoteToAdminRoleError) {
        throw new UnprocessableEntityException(err.message);
      }
      if (err instanceof PromoteToAdminUserNotFoundError) {
        throw new NotFoundException(err.message);
      }
      throw err;
    }
  }

  @Post("auth/login")
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Login" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["email", "password"],
      properties: {
        email: { type: "string", format: "email", example: "user@example.com" },
        password: { type: "string", example: "secret123" },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: "Login successful",
    schema: sessionResponseSchema,
  })
  @ApiResponse({ status: 401, description: "Invalid email or password" })
  @ApiResponse({ status: 422, description: "Invalid login input" })
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response
  ) {
    try {
      const tokens = await this.loginUseCase.execute(dto);
      this.setAuthCookies(res, tokens);
      return { user: tokens.user };
    } catch (err) {
      if (err instanceof InvalidLoginCredentialsError) {
        throw new UnauthorizedException(err.message);
      }
      if (err instanceof InvalidUserEmailError) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Post("auth/signup")
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Sign up" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["email", "password", "confirmationPassword"],
      properties: {
        email: { type: "string", format: "email", example: "user@example.com" },
        name: { type: "string", minLength: 1, maxLength: 120, example: "User" },
        password: { type: "string", minLength: 6, example: "secret" },
        confirmationPassword: {
          type: "string",
          minLength: 6,
          example: "secret",
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: "Sign-up successful",
    schema: sessionResponseSchema,
  })
  @ApiResponse({ status: 409, description: "Email already exists" })
  @ApiResponse({ status: 422, description: "Invalid sign-up input" })
  async signUp(
    @Body(new ZodValidationPipe(SignUpSchema)) dto: SignUpDto,
    @Res({ passthrough: true }) res: Response
  ) {
    try {
      const tokens = await this.signUpUseCase.execute(dto);
      this.setAuthCookies(res, tokens);
      return { user: tokens.user };
    } catch (err) {
      if (err instanceof DuplicateUserEmailError) {
        throw new ConflictException(err.message);
      }
      if (
        err instanceof InvalidUserEmailError ||
        err instanceof InvalidUserNameError ||
        err instanceof InvalidUserPasswordError
      ) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Patch("users/me/password")
  @Public()
  @UseGuards(ConnectedUserGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Change current user password" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["currentPassword", "newPassword", "confirmPassword"],
      properties: {
        currentPassword: { type: "string", minLength: 6, example: "oldpass" },
        newPassword: { type: "string", minLength: 6, example: "newpass" },
        confirmPassword: { type: "string", minLength: 6, example: "newpass" },
      },
    },
  })
  @ApiResponse({ status: 200, description: "Password changed", schema: userResponseSchema })
  @ApiResponse({ status: 401, description: "Missing or invalid connected-user token" })
  @ApiResponse({ status: 403, description: "Current password is incorrect" })
  @ApiResponse({ status: 404, description: "User not found" })
  @ApiResponse({ status: 422, description: "Invalid password input" })
  async changePassword(
    @Body(new ZodValidationPipe(ChangePasswordSchema)) dto: ChangePasswordDto,
    @ConnectedUser() user: ConnectedUserContext
  ) {
    try {
      await this.changePasswordUseCase.execute(user.id, dto);
      return {};
    } catch (err) {
      if (err instanceof WrongCurrentPasswordError) {
        throw new ForbiddenException(err.message);
      }
      if (err instanceof ChangePasswordUserNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (err instanceof InvalidUserPasswordError) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Post("auth/refresh")
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Refresh access token" })
  @ApiResponse({
    status: 200,
    description: "Access token refreshed",
    schema: sessionResponseSchema,
  })
  @ApiResponse({ status: 401, description: "Missing or invalid refresh token" })
  async refresh(
    @Req() req: Request & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refresh_token;
    const result = await this.refreshSessionUseCase.execute({
      refresh_token: refreshToken,
    });
    this.setAuthCookies(res, result);
    return { user: result.user };
  }

  @Post("auth/logout")
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Logout" })
  @ApiResponse({ status: 200, description: "Logged out" })
  async logout(
    @Req() req: Request & { cookies?: Record<string, string> },
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refresh_token;
    if (refreshToken) {
      await this.sessionTokenService.logout(refreshToken);
    }
    this.clearAuthCookies(res);
    return {};
  }

  @Get("users/me")
  @Public()
  @UseGuards(ConnectedUserGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user" })
  @ApiResponse({
    status: 200,
    description: "Current user",
    schema: userResponseSchema,
  })
  @ApiResponse({ status: 401, description: "Not authenticated" })
  async me(@ConnectedUser() user: ConnectedUserContext) {
    return { user };
  }
}
