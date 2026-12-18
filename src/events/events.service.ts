import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import type { RecordEventsDto } from './dto/record-events.dto';

/** A device clock further off than this is not trusted; the server time is used. */
const MAX_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;

/** The device's time when it is plausible, else now (wrong clocks, replays). */
export function eventTime(at: string | undefined, now: Date): Date {
  if (!at) return now;
  const time = new Date(at);
  return Math.abs(time.getTime() - now.getTime()) <= MAX_CLOCK_SKEW_MS
    ? time
    : now;
}

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: number, dto: RecordEventsDto): Promise<void> {
    const now = new Date();
    await this.prisma.appEvent.createMany({
      data: dto.events.map((event) => ({
        userid: userId,
        type: event.type,
        detail: event.detail ?? '',
        appVersion: dto.appVersion,
        platform: dto.platform,
        createdAt: eventTime(event.at, now),
      })),
    });
  }
}
