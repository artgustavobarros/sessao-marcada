import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Patch,
  Param,
  Post,
  Put,
  UseGuards,
  UnprocessableEntityException,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import {
  AcceptEventInviteSchema,
  type AcceptEventInviteDto,
} from "../application/accept-event-invite/accept-event-invite.dto";
import {
  UpdateEventInviteSchema,
  type UpdateEventInviteDto,
} from "../application/update-event-invite/update-event-invite.dto";
import {
  UpdateEventInviteNotActiveError,
  UpdateEventInviteForbiddenError,
  UpdateEventInviteNotFoundError,
} from "../application/update-event-invite/update-event-invite.errors";
import { UpdateEventInviteUseCase } from "../application/update-event-invite/update-event-invite.use-case";
import {
  type UpdateEventDto,
  UpdateEventSchema,
} from "../application/update-event/update-event.dto";
import { UpdateEventNotFoundError } from "../application/update-event/update-event.errors";
import { UpdateEventUseCase } from "../application/update-event/update-event.use-case";
import {
  AcceptEventInviteEventNotActiveError,
  AcceptEventInviteEventNotFoundError,
  DuplicateEventParticipantNameError,
} from "../application/accept-event-invite/accept-event-invite.errors";
import { AcceptEventInviteUseCase } from "../application/accept-event-invite/accept-event-invite.use-case";
import {
  ArchiveEventNotFoundError,
  EventNotActiveError,
} from "../application/archive-event/archive-event.errors";
import { ArchiveEventUseCase } from "../application/archive-event/archive-event.use-case";
import {
  type CreateEventDto,
  CreateEventSchema,
} from "../application/create-event/create-event.dto";
import { CreateEventUseCase } from "../application/create-event/create-event.use-case";
import {
  DeleteEventNotFoundError,
  EventNotArchivedError,
} from "../application/delete-event/delete-event.errors";
import { DeleteEventUseCase } from "../application/delete-event/delete-event.use-case";
import { EventNotFoundError } from "../application/get-event/get-event.errors";
import {
  GetAllEventsUseCase,
  GetEventByIdUseCase,
  GetEventBySlugUseCase,
} from "../application/get-event/get-event.use-case";
import { InvalidEventDateRangeError } from "../domain/event-date-range.value-object";
import { InvalidEventDateTimeOptionError } from "../domain/event-date-time-option";
import { InvalidEventAvailabilityError } from "../domain/event-availability-slot";
import { InvalidEventNameError } from "../domain/event-name.value-object";
import { InvalidEventParticipantNameError } from "../domain/event-participant-name.value-object";
import { GetBestDatesEventNotFoundError } from "../application/get-best-dates/get-best-dates.errors";
import { GetBestDatesUseCase } from "../application/get-best-dates/get-best-dates.use-case";
import { ZodValidationPipe } from "./zod-validation.pipe";
import { ConnectedUser } from "../../auth/connected-user.decorator";
import { ConnectedUserGuard } from "../../auth/connected-user.guard";
import type { ConnectedUser as ConnectedUserContext } from "../../auth/connected-user-token.service";
import { Public } from "../../auth/public.decorator";
import { Roles } from "../../auth/roles.decorator";
import { RolesGuard } from "../../auth/roles.guard";

const eventResponseSchema = {
  type: "object",
  required: [
    "id",
    "name",
    "slug",
    "start_date",
    "finish_date",
    "date_time_options",
    "participants_count",
    "status",
  ],
  properties: {
    id: { type: "string", format: "uuid" },
    name: { type: "string", example: "Team Retrospective" },
    slug: { type: "string", example: "team-retrospective" },
    start_date: { type: "string", format: "date-time" },
    finish_date: { type: "string", format: "date-time" },
    date_time_options: {
      type: "array",
      items: {
        type: "object",
        required: ["date", "startHour", "slot_start_at", "slot_end_at"],
        properties: {
          date: { type: "string", format: "date", example: "2026-06-03" },
          startHour: {
            type: "integer",
            minimum: 0,
            maximum: 23,
            example: 9,
          },
          slot_start_at: { type: "string", format: "date-time" },
          slot_end_at: { type: "string", format: "date-time" },
        },
      },
    },
    participants_count: { type: "integer", minimum: 0, example: 3 },
    status: {
      type: "string",
      enum: ["active", "archived", "finished"],
      example: "active",
    },
  },
};

const bestDateResponseSchema = {
  type: "object",
  required: [
    "date",
    "startHour",
    "count",
    "totalParticipants",
    "participants",
    "tier",
  ],
  properties: {
    date: { type: "string", format: "date", example: "2026-06-03" },
    startHour: {
      type: "integer",
      nullable: true,
      minimum: 0,
      maximum: 23,
      example: 9,
    },
    count: { type: "integer", minimum: 1, example: 3 },
    totalParticipants: { type: "integer", minimum: 1, example: 5 },
    participants: {
      type: "array",
      items: { type: "string" },
      example: ["Arthur Costa", "Alice Silva"],
    },
    tier: {
      type: "string",
      enum: ["perfect_match", "day_and_hour", "day_only"],
      example: "day_and_hour",
    },
  },
};

@ApiBearerAuth()
@ApiTags("events")
@Controller("events")
export class EventsController {
  constructor(
    private readonly acceptEventInviteUseCase: AcceptEventInviteUseCase,
    private readonly updateEventInviteUseCase: UpdateEventInviteUseCase,
    private readonly archiveEventUseCase: ArchiveEventUseCase,
    private readonly createEventUseCase: CreateEventUseCase,
    private readonly deleteEventUseCase: DeleteEventUseCase,
    private readonly getAllEventsUseCase: GetAllEventsUseCase,
    private readonly getBestDatesUseCase: GetBestDatesUseCase,
    private readonly getEventByIdUseCase: GetEventByIdUseCase,
    private readonly getEventBySlugUseCase: GetEventBySlugUseCase,
    private readonly updateEventUseCase: UpdateEventUseCase
  ) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles("admin")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create event" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "date_time_options"],
      properties: {
        name: { type: "string", example: "Team Retrospective" },
        date_time_options: {
          type: "array",
          items: {
            type: "object",
            required: ["slot_start_at"],
            properties: {
              slot_start_at: {
                type: "string",
                format: "date-time",
                example: "2026-06-03T12:00:00.000Z",
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: "Event created" })
  @ApiResponse({ status: 401, description: "Missing or invalid authorization token" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 422, description: "Invalid event name or date range" })
  async create(
    @Body(new ZodValidationPipe(CreateEventSchema)) dto: CreateEventDto,
    @ConnectedUser() user: ConnectedUserContext
  ) {
    try {
      return await this.createEventUseCase.execute(dto, user.id);
    } catch (err) {
      if (
        err instanceof InvalidEventNameError ||
        err instanceof InvalidEventDateRangeError ||
        err instanceof InvalidEventDateTimeOptionError
      ) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Post(":slug/invite")
  @Public()
  @UseGuards(ConnectedUserGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Accept event invite" })
  @ApiParam({ name: "slug", description: "Event slug" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "availabilities"],
      properties: {
        name: { type: "string", example: "Arthur Costa" },
        availabilities: {
          type: "array",
          items: {
            type: "object",
            required: ["date", "startHour"],
            properties: {
              date: { type: "string", format: "date", example: "2026-06-03" },
              startHour: { type: "integer", minimum: 0, maximum: 23, example: 9 },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: "Invite accepted" })
  @ApiResponse({ status: 401, description: "Missing or invalid connected-user token" })
  @ApiResponse({ status: 403, description: "Only guest users can select dates" })
  @ApiResponse({ status: 404, description: "Event not found" })
  @ApiResponse({ status: 409, description: "Event not active or duplicate participant name" })
  @ApiResponse({ status: 422, description: "Invalid participant name or availability" })
  async acceptInvite(
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(AcceptEventInviteSchema))
    dto: AcceptEventInviteDto,
    @ConnectedUser() user: ConnectedUserContext
  ) {
    if (user.role !== "guest") {
      throw new ForbiddenException("Only guest users can select dates");
    }

    try {
      return await this.acceptEventInviteUseCase.execute(slug, dto, user.id);
    } catch (err) {
      if (
        err instanceof InvalidEventParticipantNameError ||
        err instanceof InvalidEventAvailabilityError
      ) {
        throw new UnprocessableEntityException(err.message);
      }
      if (err instanceof AcceptEventInviteEventNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (
        err instanceof AcceptEventInviteEventNotActiveError ||
        err instanceof DuplicateEventParticipantNameError
      ) {
        throw new ConflictException(err.message);
      }
      throw err;
    }
  }

  @Put(":slug/invite")
  @Public()
  @UseGuards(ConnectedUserGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update event invite" })
  @ApiParam({ name: "slug", description: "Event slug" })
  @ApiBody({
    schema: {
      type: "object",
      required: ["participantId", "availabilities"],
      properties: {
        participantId: { type: "string", format: "uuid" },
        availabilities: {
          type: "array",
          items: {
            type: "object",
            required: ["date", "startHour"],
            properties: {
              date: { type: "string", format: "date", example: "2026-06-03" },
              startHour: { type: "integer", minimum: 0, maximum: 23, example: 9 },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: "Invite updated" })
  @ApiResponse({ status: 403, description: "Only guest users can update dates" })
  @ApiResponse({ status: 404, description: "Participant or event not found" })
  @ApiResponse({ status: 422, description: "Event not active or invalid availability" })
  async updateInvite(
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(UpdateEventInviteSchema))
    dto: UpdateEventInviteDto,
    @ConnectedUser() user: ConnectedUserContext
  ) {
    if (user.role !== "guest") {
      throw new ForbiddenException("Only guest users can update dates");
    }

    try {
      return await this.updateEventInviteUseCase.execute(slug, dto, user.id);
    } catch (err) {
      if (err instanceof UpdateEventInviteForbiddenError) {
        throw new ForbiddenException(err.message);
      }
      if (err instanceof InvalidEventAvailabilityError) {
        throw new UnprocessableEntityException(err.message);
      }
      if (err instanceof UpdateEventInviteNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (err instanceof UpdateEventInviteNotActiveError) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Patch(":id/archive")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Archive event" })
  @ApiParam({ name: "id", description: "Event ID" })
  @ApiResponse({ status: 200, description: "Event archived" })
  @ApiResponse({ status: 401, description: "Missing or invalid authorization token" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Event not found" })
  @ApiResponse({ status: 409, description: "Event is not active" })
  async archive(@Param("id") id: string) {
    try {
      return await this.archiveEventUseCase.execute(id);
    } catch (err) {
      if (err instanceof ArchiveEventNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (err instanceof EventNotActiveError) {
        throw new ConflictException(err.message);
      }
      throw err;
    }
  }

  @Put(":id")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Edit event" })
  @ApiParam({ name: "id", description: "Event ID" })
  @ApiResponse({ status: 200, description: "Event updated" })
  @ApiResponse({ status: 401, description: "Missing or invalid authorization token" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Event not found" })
  @ApiResponse({ status: 422, description: "Invalid event input" })
  async update(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateEventSchema)) dto: UpdateEventDto
  ) {
    try {
      return await this.updateEventUseCase.execute(id, dto);
    } catch (err) {
      if (err instanceof UpdateEventNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (
        err instanceof InvalidEventNameError ||
        err instanceof InvalidEventDateRangeError ||
        err instanceof InvalidEventDateTimeOptionError
      ) {
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Delete(":id")
  @UseGuards(RolesGuard)
  @Roles("admin")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Delete archived event" })
  @ApiParam({ name: "id", description: "Event ID" })
  @ApiResponse({ status: 200, description: "Archived event deleted" })
  @ApiResponse({ status: 401, description: "Missing or invalid authorization token" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Event not found" })
  @ApiResponse({ status: 409, description: "Event is not archived" })
  async delete(@Param("id") id: string) {
    try {
      return await this.deleteEventUseCase.execute(id);
    } catch (err) {
      if (err instanceof DeleteEventNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (err instanceof EventNotArchivedError) {
        throw new ConflictException(err.message);
      }
      throw err;
    }
  }

  @Get()
  @UseGuards(ConnectedUserGuard)
  @ApiOperation({ summary: "List all events" })
  @ApiResponse({
    status: 200,
    description: "Array of events",
    schema: {
      type: "array",
      items: eventResponseSchema,
    },
  })
  @ApiResponse({ status: 401, description: "Missing or invalid authorization token" })
  async getAll(@ConnectedUser() user: ConnectedUserContext) {
    return await this.getAllEventsUseCase.execute(user.id);
  }

  @Get(":slug/best-dates")
  @Public()
  @ApiOperation({ summary: "Get best dates for event" })
  @ApiParam({ name: "slug", description: "Event slug" })
  @ApiResponse({
    status: 200,
    description: "All ranked best date candidates",
    schema: {
      type: "array",
      items: bestDateResponseSchema,
    },
  })
  @ApiResponse({ status: 404, description: "Event not found" })
  async getBestDates(@Param("slug") slug: string) {
    try {
      return await this.getBestDatesUseCase.execute(slug);
    } catch (err) {
      if (err instanceof GetBestDatesEventNotFoundError) {
        throw new NotFoundException(err.message);
      }
      throw err;
    }
  }

  @Get("slug/:slug")
  @Public()
  @ApiOperation({ summary: "Get event by slug" })
  @ApiParam({ name: "slug", description: "Event slug" })
  @ApiResponse({
    status: 200,
    description: "Event details",
    schema: eventResponseSchema,
  })
  @ApiResponse({ status: 404, description: "Event not found" })
  async getBySlug(@Param("slug") slug: string) {
    try {
      return await this.getEventBySlugUseCase.execute(slug);
    } catch (err) {
      if (err instanceof EventNotFoundError) { throw new NotFoundException(err.message); }
      throw err;
    }
  }

  @Get(":id")
  @Public()
  @ApiOperation({ summary: "Get event by ID" })
  @ApiParam({ name: "id", description: "Event ID" })
  @ApiResponse({
    status: 200,
    description: "Event details",
    schema: eventResponseSchema,
  })
  @ApiResponse({ status: 404, description: "Event not found" })
  async getById(@Param("id") id: string) {
    try {
      return await this.getEventByIdUseCase.execute(id);
    } catch (err) {
      if (err instanceof EventNotFoundError) { throw new NotFoundException(err.message); }
      throw err;
    }
  }
}
