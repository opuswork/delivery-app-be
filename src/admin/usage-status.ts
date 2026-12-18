import type { UsageStatus } from './dto/usage.dto';

export interface StatusInput {
  month: number;
  lastRecordedAt: string | null;
  lastOpenedAt: string | null;
  recordStartsMonth: number;
  speechErrorsMonth: number;
}

/** Tries this month below which an account is not called struggling. */
export const STRUGGLING_MIN_TRIES = 3;

/**
 * See UsageStatus. `recentSince` is 7 days ago, Korean time, in the same
 * "yyyy-mm-dd hh:mm" format as the timestamps (they compare as strings).
 */
export function usageStatus(
  account: StatusInput,
  recentSince: string,
): UsageStatus {
  const tries = account.recordStartsMonth;
  if (
    tries >= STRUGGLING_MIN_TRIES &&
    (account.month === 0 || account.speechErrorsMonth * 2 >= tries)
  ) {
    return 'struggling';
  }
  if (account.lastRecordedAt && account.lastRecordedAt >= recentSince) {
    return 'active';
  }
  if (account.lastOpenedAt && account.lastOpenedAt >= recentSince) {
    return 'opens_only';
  }
  if (account.lastRecordedAt || account.lastOpenedAt) return 'dormant';
  return 'never_used';
}
