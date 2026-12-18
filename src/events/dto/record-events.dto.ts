import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const EVENT_TYPES = [
  'app_open',
  'record_start',
  'record_complete',
  'speech_error',
  'save_success',
  'save_fail',
  'handsfree_on',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const PLATFORMS = ['android', 'ios', 'web'] as const;
export type Platform = (typeof PLATFORMS)[number];

/** Most events one request may carry; the app sends them every few seconds. */
export const MAX_EVENTS = 50;

export class AppEventDto {
  @IsIn(EVENT_TYPES)
  type!: EventType;

  /** e.g. the speech error code. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  detail?: string;

  /** When it happened on the device (ISO 8601); the server time when missing. */
  @IsOptional()
  @IsISO8601({ strict: true })
  at?: string;
}

export class RecordEventsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EVENTS)
  @ValidateNested({ each: true })
  @Type(() => AppEventDto)
  events!: AppEventDto[];

  /** The store app's version, or "web". */
  @IsString()
  @MaxLength(20)
  appVersion!: string;

  @IsIn(PLATFORMS)
  platform!: Platform;
}
