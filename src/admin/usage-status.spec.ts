import { usageStatus, type StatusInput } from './usage-status';

const RECENT = '2026-12-12 10:00';
const base: StatusInput = {
  month: 0,
  lastRecordedAt: null,
  lastOpenedAt: null,
  recordStartsMonth: 0,
  speechErrorsMonth: 0,
};

describe('usageStatus', () => {
  it('is never_used with no saves and no opens', () => {
    expect(usageStatus(base, RECENT)).toBe('never_used');
  });

  it('is active after a save in the last 7 days', () => {
    expect(
      usageStatus(
        { ...base, month: 2, lastRecordedAt: '2026-12-18 09:00' },
        RECENT,
      ),
    ).toBe('active');
  });

  it('is opens_only when opened recently without saving', () => {
    expect(
      usageStatus(
        {
          ...base,
          lastRecordedAt: '2026-11-01 09:00',
          lastOpenedAt: '2026-12-18 09:00',
        },
        RECENT,
      ),
    ).toBe('opens_only');
  });

  it('is dormant when the last use is older than 7 days', () => {
    expect(
      usageStatus({ ...base, lastOpenedAt: '2026-12-01 09:00' }, RECENT),
    ).toBe('dormant');
  });

  it('is struggling when recording is tried but nothing is saved', () => {
    expect(
      usageStatus(
        { ...base, recordStartsMonth: 3, lastOpenedAt: '2026-12-18 09:00' },
        RECENT,
      ),
    ).toBe('struggling');
  });

  it('is struggling when speech fails at least half the time', () => {
    expect(
      usageStatus(
        {
          ...base,
          month: 4,
          lastRecordedAt: '2026-12-18 09:00',
          recordStartsMonth: 10,
          speechErrorsMonth: 5,
        },
        RECENT,
      ),
    ).toBe('struggling');
  });

  it('is not struggling after only a couple of tries', () => {
    expect(
      usageStatus(
        { ...base, recordStartsMonth: 2, lastOpenedAt: '2026-12-18 09:00' },
        RECENT,
      ),
    ).toBe('opens_only');
  });
});
