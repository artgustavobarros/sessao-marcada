import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AcceptEventInviteUseCase } from "./application/accept-event-invite/accept-event-invite.use-case";
import { ArchiveEventUseCase } from "./application/archive-event/archive-event.use-case";
import { CreateEventUseCase } from "./application/create-event/create-event.use-case";
import { DeleteEventUseCase } from "./application/delete-event/delete-event.use-case";
import { GetBestDatesUseCase } from "./application/get-best-dates/get-best-dates.use-case";
import {
  GetAllEventsUseCase,
  GetEventByIdUseCase,
  GetEventBySlugUseCase,
} from "./application/get-event/get-event.use-case";
import { UpdateEventUseCase } from "./application/update-event/update-event.use-case";
import { UpdateEventInviteUseCase } from "./application/update-event-invite/update-event-invite.use-case";
import { EVENT_REPOSITORY } from "./domain/event.repository";
import { DrizzleEventRepository } from "./infrastructure/drizzle/drizzle-event.repository";
import { EventsController } from "./presentation/events.controller";

@Module({
  imports: [AuthModule],
  controllers: [EventsController],
  providers: [
    DrizzleEventRepository,
    {
      provide: EVENT_REPOSITORY,
      useExisting: DrizzleEventRepository,
    },
    {
      provide: AcceptEventInviteUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new AcceptEventInviteUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: UpdateEventInviteUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new UpdateEventInviteUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: UpdateEventUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new UpdateEventUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: ArchiveEventUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new ArchiveEventUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: CreateEventUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new CreateEventUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: DeleteEventUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new DeleteEventUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: GetBestDatesUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new GetBestDatesUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: GetAllEventsUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new GetAllEventsUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: GetEventByIdUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new GetEventByIdUseCase(repo),
      inject: [DrizzleEventRepository],
    },
    {
      provide: GetEventBySlugUseCase,
      useFactory: (repo: DrizzleEventRepository) =>
        new GetEventBySlugUseCase(repo),
      inject: [DrizzleEventRepository],
    },
  ],
})
export class EventsModule {}
