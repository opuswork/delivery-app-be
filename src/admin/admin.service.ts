import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import {
  USAGE_STATUSES,
  type DailyUsageDto,
  type ErrorCountDto,
  type PeriodSummaryDto,
  type RecentEventDto,
  type UsageSeriesPointDto,
  type UsageStatus,
  type UsageSummaryDto,
  type UserUsageDto,
} from './dto/usage.dto';
import type { UsageUnit } from './dto/usage-series.query';
import { usageStatus } from './usage-status';

/** How many periods the trend shows, ending with the current one. */
export const SERIES_LENGTH: Record<UsageUnit, number> = {
  day: 30,
  week: 12,
  month: 12,
};

/** Days in the per-day grid: 8 whole weeks (Monday to Sunday), ending this week. */
export const DAILY_WEEKS = 8;

/** Events listed for one account. */
export const RECENT_EVENTS_LIMIT = 100;

interface PeriodStartsRow {
  today: string;
  week: string;
  month: string;
  /** 7 days ago, "yyyy-mm-dd hh:mm". */
  recent: string;
}

type AccountRow = Omit<UserUsageDto, 'status'>;

type PeriodKey = 'today' | 'week' | 'month';
const OPENS_KEY = {
  today: 'opensToday',
  week: 'opensWeek',
  month: 'opensMonth',
} as const satisfies Record<PeriodKey, keyof AccountRow>;

function periodSummary(
  accounts: UserUsageDto[],
  key: PeriodKey,
  start: string,
): PeriodSummaryDto {
  const opensKey = OPENS_KEY[key];
  return {
    deliveries: accounts.reduce((sum, account) => sum + account[key], 0),
    activeUsers: accounts.filter((account) => account[key] > 0).length,
    // "yyyy-mm-dd hh:mm" and "yyyy-mm-dd" compare correctly as strings.
    newUsers: accounts.filter((account) => account.createdAt >= start).length,
    opens: accounts.reduce((sum, account) => sum + account[opensKey], 0),
    openUsers: accounts.filter((account) => account[opensKey] > 0).length,
  };
}

/**
 * Usage = deliveries recorded, counted by when they were saved ("createdAt"),
 * not by 납품일, plus the events the app sends (opens, recordings, errors).
 * Timestamps are stored in UTC; periods are in Korean time and weeks start on
 * Monday (date_trunc).
 */
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async usageSummary(): Promise<UsageSummaryDto> {
    const [starts] = await this.prisma.$queryRaw<PeriodStartsRow[]>`
      SELECT to_char(date_trunc('day', now() AT TIME ZONE 'Asia/Seoul'), 'YYYY-MM-DD') AS today,
             to_char(date_trunc('week', now() AT TIME ZONE 'Asia/Seoul'), 'YYYY-MM-DD') AS week,
             to_char(date_trunc('month', now() AT TIME ZONE 'Asia/Seoul'), 'YYYY-MM-DD') AS month,
             to_char(now() AT TIME ZONE 'Asia/Seoul' - interval '7 days', 'YYYY-MM-DD HH24:MI') AS recent`;

    // Each source is counted per account first, so joining them does not multiply rows.
    const rows = await this.prisma.$queryRaw<AccountRow[]>`
      WITH recorded AS (
        SELECT userid, ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul' AS at
        FROM delivery_records
      ),
      saves AS (
        SELECT userid,
               COUNT(*) FILTER (WHERE at >= ${starts.today}::timestamp)::int AS today,
               COUNT(*) FILTER (WHERE at >= ${starts.week}::timestamp)::int AS week,
               COUNT(*) FILTER (WHERE at >= ${starts.month}::timestamp)::int AS month,
               COUNT(*)::int AS total,
               MAX(at) AS last
        FROM recorded
        GROUP BY userid
      ),
      events AS (
        SELECT userid, type, ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul' AS at
        FROM app_events
      ),
      activity AS (
        SELECT userid,
               COUNT(*) FILTER (WHERE type = 'app_open' AND at >= ${starts.today}::timestamp)::int AS "opensToday",
               COUNT(*) FILTER (WHERE type = 'app_open' AND at >= ${starts.week}::timestamp)::int AS "opensWeek",
               COUNT(*) FILTER (WHERE type = 'app_open' AND at >= ${starts.month}::timestamp)::int AS "opensMonth",
               MAX(at) FILTER (WHERE type = 'app_open') AS "lastOpen",
               COUNT(*) FILTER (WHERE type = 'record_start' AND at >= ${starts.month}::timestamp)::int AS "recordStartsMonth",
               COUNT(*) FILTER (WHERE type = 'speech_error' AND at >= ${starts.month}::timestamp)::int AS "speechErrorsMonth",
               COUNT(*) FILTER (WHERE type = 'save_fail' AND at >= ${starts.month}::timestamp)::int AS "saveFailsMonth"
        FROM events
        GROUP BY userid
      ),
      latest AS (
        SELECT DISTINCT ON (userid) userid, "appVersion", platform
        FROM app_events
        ORDER BY userid, "createdAt" DESC, id DESC
      )
      SELECT u.id, u."fullName", u.phone,
             to_char((u."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul',
                     'YYYY-MM-DD HH24:MI') AS "createdAt",
             COALESCE(s.today, 0) AS today,
             COALESCE(s.week, 0) AS week,
             COALESCE(s.month, 0) AS month,
             COALESCE(s.total, 0) AS total,
             to_char(s.last, 'YYYY-MM-DD HH24:MI') AS "lastRecordedAt",
             COALESCE(a."opensToday", 0) AS "opensToday",
             COALESCE(a."opensWeek", 0) AS "opensWeek",
             COALESCE(a."opensMonth", 0) AS "opensMonth",
             to_char(a."lastOpen", 'YYYY-MM-DD HH24:MI') AS "lastOpenedAt",
             COALESCE(a."recordStartsMonth", 0) AS "recordStartsMonth",
             COALESCE(a."speechErrorsMonth", 0) AS "speechErrorsMonth",
             COALESCE(a."saveFailsMonth", 0) AS "saveFailsMonth",
             l."appVersion", l.platform
      FROM users u
      LEFT JOIN saves s ON s.userid = u.id
      LEFT JOIN activity a ON a.userid = u.id
      LEFT JOIN latest l ON l.userid = u.id
      ORDER BY month DESC, total DESC, u.id DESC`;

    const [first] = await this.prisma.$queryRaw<{ since: string | null }[]>`
      SELECT to_char((MIN("createdAt") AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul',
                     'YYYY-MM-DD HH24:MI') AS since
      FROM app_events`;

    const accounts: UserUsageDto[] = rows.map((row) => ({
      ...row,
      status: usageStatus(row, starts.recent),
    }));
    const statusCounts = Object.fromEntries(
      USAGE_STATUSES.map((status) => [
        status,
        accounts.filter((account) => account.status === status).length,
      ]),
    ) as Record<UsageStatus, number>;

    return {
      periodStarts: {
        today: starts.today,
        week: starts.week,
        month: starts.month,
      },
      trackingSince: first?.since ?? null,
      users: accounts.length,
      withPhone: accounts.filter((account) => account.phone).length,
      totalDeliveries: accounts.reduce(
        (sum, account) => sum + account.total,
        0,
      ),
      today: periodSummary(accounts, 'today', starts.today),
      week: periodSummary(accounts, 'week', starts.week),
      month: periodSummary(accounts, 'month', starts.month),
      statusCounts,
      accounts,
    };
  }

  /** Deliveries and app opens per day/week/month, oldest first, including empty periods. */
  async usageSeries(
    unit: UsageUnit,
    userId?: number,
  ): Promise<UsageSeriesPointDto[]> {
    await this.assertUser(userId);
    const account = userId ?? null;
    const step = `1 ${unit}`;
    return this.prisma.$queryRaw<UsageSeriesPointDto[]>`
      WITH periods AS (
        SELECT generate_series(
          date_trunc(${unit}::text, now() AT TIME ZONE 'Asia/Seoul')
            - (${SERIES_LENGTH[unit] - 1}::int * ${step}::interval),
          date_trunc(${unit}::text, now() AT TIME ZONE 'Asia/Seoul'),
          ${step}::interval
        ) AS start
      ),
      saves AS (
        SELECT date_trunc(${unit}::text, ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') AS start,
               COUNT(*)::int AS deliveries,
               COUNT(DISTINCT userid)::int AS "activeUsers"
        FROM delivery_records
        WHERE ${account}::int IS NULL OR userid = ${account}::int
        GROUP BY 1
      ),
      opens AS (
        SELECT date_trunc(${unit}::text, ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') AS start,
               COUNT(*)::int AS opens,
               COUNT(DISTINCT userid)::int AS "openUsers"
        FROM app_events
        WHERE type = 'app_open' AND (${account}::int IS NULL OR userid = ${account}::int)
        GROUP BY 1
      )
      SELECT to_char(p.start, 'YYYY-MM-DD') AS period,
             COALESCE(s.deliveries, 0) AS deliveries,
             COALESCE(s."activeUsers", 0) AS "activeUsers",
             COALESCE(o.opens, 0) AS opens,
             COALESCE(o."openUsers", 0) AS "openUsers"
      FROM periods p
      LEFT JOIN saves s ON s.start = p.start
      LEFT JOIN opens o ON o.start = p.start
      ORDER BY p.start`;
  }

  /** One account's deliveries, opens and speech errors per day, for the last 8 weeks. */
  async dailyUsage(userId: number): Promise<DailyUsageDto[]> {
    await this.assertUser(userId);
    return this.prisma.$queryRaw<DailyUsageDto[]>`
      WITH days AS (
        SELECT generate_series(
          date_trunc('week', now() AT TIME ZONE 'Asia/Seoul') - (${DAILY_WEEKS - 1}::int * interval '1 week'),
          date_trunc('week', now() AT TIME ZONE 'Asia/Seoul') + interval '6 days',
          interval '1 day'
        ) AS day
      ),
      saves AS (
        SELECT date_trunc('day', ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') AS day,
               COUNT(*)::int AS n
        FROM delivery_records WHERE userid = ${userId}
        GROUP BY 1
      ),
      events AS (
        SELECT date_trunc('day', ("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') AS day,
               COUNT(*) FILTER (WHERE type = 'app_open')::int AS opens,
               COUNT(*) FILTER (WHERE type = 'speech_error')::int AS errors
        FROM app_events WHERE userid = ${userId}
        GROUP BY 1
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
             COALESCE(s.n, 0) AS deliveries,
             COALESCE(e.opens, 0) AS opens,
             COALESCE(e.errors, 0) AS "speechErrors"
      FROM days d
      LEFT JOIN saves s ON s.day = d.day
      LEFT JOIN events e ON e.day = d.day
      ORDER BY d.day`;
  }

  /** Speech errors, empty recordings and failed saves by code, over the trend's range for the unit. */
  async errorCounts(
    unit: UsageUnit,
    userId?: number,
  ): Promise<ErrorCountDto[]> {
    await this.assertUser(userId);
    const account = userId ?? null;
    const step = `1 ${unit}`;
    return this.prisma.$queryRaw<ErrorCountDto[]>`
      SELECT type, detail, COUNT(*)::int AS count, COUNT(DISTINCT userid)::int AS users
      FROM app_events
      WHERE (type IN ('speech_error', 'save_fail')
             OR (type = 'record_complete' AND detail = 'empty'))
        AND (${account}::int IS NULL OR userid = ${account}::int)
        AND (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul')
            >= date_trunc(${unit}::text, now() AT TIME ZONE 'Asia/Seoul')
               - (${SERIES_LENGTH[unit] - 1}::int * ${step}::interval)
      GROUP BY type, detail
      ORDER BY count DESC, type, detail`;
  }

  /** One account's latest events, newest first. */
  async recentEvents(userId: number): Promise<RecentEventDto[]> {
    await this.assertUser(userId);
    return this.prisma.$queryRaw<RecentEventDto[]>`
      SELECT type, detail, "appVersion", platform,
             to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul',
                     'YYYY-MM-DD HH24:MI:SS') AS at
      FROM app_events
      WHERE userid = ${userId}
      ORDER BY "createdAt" DESC, id DESC
      LIMIT ${RECENT_EVENTS_LIMIT}`;
  }

  private async assertUser(userId: number | undefined): Promise<void> {
    if (userId === undefined) return;
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('사용자를 찾을 수 없습니다.');
  }
}
