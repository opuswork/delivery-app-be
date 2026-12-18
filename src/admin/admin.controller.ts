import { Controller, Get, Query, UseGuards } from '@nestjs/common';

import { AdminGuard } from '../common/guards/admin.guard';
import { AdminService } from './admin.service';
import type {
  DailyUsageDto,
  ErrorCountDto,
  RecentEventDto,
  UsageSeriesPointDto,
  UsageSummaryDto,
} from './dto/usage.dto';
import { UsageSeriesQuery } from './dto/usage-series.query';
import { UserIdQuery } from './dto/user-id.query';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /** Totals and every account's saves, opens and errors today / this week / this month. */
  @Get('usage')
  usage(): Promise<UsageSummaryDto> {
    return this.adminService.usageSummary();
  }

  @Get('usage/series')
  series(@Query() query: UsageSeriesQuery): Promise<UsageSeriesPointDto[]> {
    return this.adminService.usageSeries(query.unit, query.userId);
  }

  /** Speech errors and failed saves by error code (same range as the series). */
  @Get('usage/errors')
  errors(@Query() query: UsageSeriesQuery): Promise<ErrorCountDto[]> {
    return this.adminService.errorCounts(query.unit, query.userId);
  }

  /** One account, per day for the last 8 weeks. */
  @Get('usage/daily')
  daily(@Query() query: UserIdQuery): Promise<DailyUsageDto[]> {
    return this.adminService.dailyUsage(query.userId);
  }

  /** One account's latest events. */
  @Get('usage/events')
  events(@Query() query: UserIdQuery): Promise<RecentEventDto[]> {
    return this.adminService.recentEvents(query.userId);
  }
}
