import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import type { AuthUser } from '../common/types/auth.types';
import { RecordEventsDto } from './dto/record-events.dto';
import { EventsService } from './events.service';

/** What people do in the app, for the usage dashboard. */
@Controller('events')
@UseGuards(JwtAuthGuard, ThrottlerGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @HttpCode(204)
  record(
    @CurrentUser() auth: AuthUser,
    @Body() dto: RecordEventsDto,
  ): Promise<void> {
    return this.eventsService.record(auth.id, dto);
  }
}
