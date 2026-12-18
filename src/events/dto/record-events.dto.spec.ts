import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';

import { MAX_EVENTS, RecordEventsDto } from './record-events.dto';

function flatten(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((e) =>
    e.children?.length
      ? flatten(e.children, `${prefix}${e.property}.`)
      : [`${prefix}${e.property}`],
  );
}

function errorsFor(body: Record<string, unknown>): string[] {
  return flatten(validateSync(plainToInstance(RecordEventsDto, body)));
}

const valid = {
  appVersion: '1.0',
  platform: 'android',
  events: [
    { type: 'app_open' },
    { type: 'speech_error', detail: 'no-speech', at: '2026-12-19T01:02:03Z' },
  ],
};

describe('RecordEventsDto', () => {
  it('accepts a batch of events', () => {
    expect(errorsFor(valid)).toEqual([]);
  });

  it('rejects an unknown event type', () => {
    expect(errorsFor({ ...valid, events: [{ type: 'hack' }] })).toEqual([
      'events.0.type',
    ]);
  });

  it('rejects an empty or too large batch', () => {
    expect(errorsFor({ ...valid, events: [] })).toEqual(['events']);
    const many = Array.from({ length: MAX_EVENTS + 1 }, () => ({
      type: 'app_open',
    }));
    expect(errorsFor({ ...valid, events: many })).toEqual(['events']);
  });

  it('rejects an unknown platform and a bad time', () => {
    expect(
      errorsFor({
        ...valid,
        platform: 'windows',
        events: [{ type: 'app_open', at: 'yesterday' }],
      }),
    ).toEqual(['events.0.at', 'platform']);
  });
});
