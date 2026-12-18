/** Deliveries recorded in a period, and how many users recorded them. */
export interface PeriodUsageDto {
  deliveries: number;
  activeUsers: number;
}

/**
 * How an account is doing, worked out from saves and app events:
 * - struggling: tries to record (3+ times this month) but saves nothing, or
 *   speech recognition fails at least half the time
 * - active: saved something in the last 7 days
 * - opens_only: opened the app in the last 7 days but saved nothing
 * - dormant: used it before, nothing in the last 7 days
 * - never_used: no saves and no app opens at all
 */
export const USAGE_STATUSES = [
  'struggling',
  'active',
  'opens_only',
  'dormant',
  'never_used',
] as const;
export type UsageStatus = (typeof USAGE_STATUSES)[number];

/** One account: a device (no name) or a member from before the app dropped login. */
export interface UserUsageDto {
  id: number;
  /** Empty for device accounts. */
  fullName: string;
  /** Digits only; null until entered in the app. */
  phone: string | null;
  /** When the app was first opened (Korean time, "yyyy-mm-dd hh:mm"). */
  createdAt: string;
  /** Deliveries saved. */
  today: number;
  week: number;
  month: number;
  total: number;
  /** Korean time, "yyyy-mm-dd hh:mm"; null when nothing was ever recorded. */
  lastRecordedAt: string | null;
  /** Times the app was opened. */
  opensToday: number;
  opensWeek: number;
  opensMonth: number;
  /** Korean time, "yyyy-mm-dd hh:mm"; null when never seen opening the app. */
  lastOpenedAt: string | null;
  recordStartsMonth: number;
  speechErrorsMonth: number;
  saveFailsMonth: number;
  /** From the latest event; null before the app sent any. */
  appVersion: string | null;
  platform: string | null;
  status: UsageStatus;
}

export interface PeriodSummaryDto extends PeriodUsageDto {
  /** Accounts created (app first opened) in the period. */
  newUsers: number;
  /** Times the app was opened, and by how many accounts. */
  opens: number;
  openUsers: number;
}

export interface UsageSummaryDto {
  /** Start of each period in Korean time, yyyy-mm-dd (weeks start on Monday). */
  periodStarts: { today: string; week: string; month: string };
  /** First app event received (Korean time, yyyy-mm-dd hh:mm); opens before it are unknown. */
  trackingSince: string | null;
  users: number;
  /** Accounts that entered a phone number. */
  withPhone: number;
  totalDeliveries: number;
  today: PeriodSummaryDto;
  week: PeriodSummaryDto;
  month: PeriodSummaryDto;
  statusCounts: Record<UsageStatus, number>;
  accounts: UserUsageDto[];
}

export interface UsageSeriesPointDto extends PeriodUsageDto {
  /** Start of the period, yyyy-mm-dd in Korean time. */
  period: string;
  /** Times the app was opened, and by how many accounts. */
  opens: number;
  openUsers: number;
}

/** One day in Korean time, for the per-day grid. */
export interface DailyUsageDto {
  date: string;
  deliveries: number;
  opens: number;
  speechErrors: number;
}

/**
 * How often each speech error, failed save, or recording that heard nothing
 * (record_complete with detail "empty") happened.
 */
export interface ErrorCountDto {
  type: 'speech_error' | 'save_fail' | 'record_complete';
  /** The error code the app reported, e.g. "not-allowed"; "empty" for record_complete. */
  detail: string;
  count: number;
  users: number;
}

export interface RecentEventDto {
  type: string;
  detail: string;
  appVersion: string;
  platform: string;
  /** Korean time, "yyyy-mm-dd hh:mm:ss". */
  at: string;
}
