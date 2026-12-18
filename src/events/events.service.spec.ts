import { eventTime } from './events.service';

describe('eventTime', () => {
  const now = new Date('2026-12-19T03:00:00Z');

  it('uses the device time when it is within a day', () => {
    expect(eventTime('2026-12-19T02:59:00Z', now)).toEqual(
      new Date('2026-12-19T02:59:00Z'),
    );
  });

  it('uses the server time when missing or too far off', () => {
    expect(eventTime(undefined, now)).toBe(now);
    expect(eventTime('2026-12-17T00:00:00Z', now)).toBe(now);
    expect(eventTime('2027-01-01T00:00:00Z', now)).toBe(now);
  });
});
