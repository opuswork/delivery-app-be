import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';

/** Korean mobile number, digits only after removing hyphens and spaces. */
export const PHONE_PATTERN = /^01[0-9]{8,9}$/;

export class UpdatePhoneDto {
  /** e.g. "010-1234-5678" or "01012345678"; stored as digits only. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
  )
  @IsString()
  @Matches(PHONE_PATTERN, { message: '휴대전화번호를 확인해 주세요.' })
  phone!: string;
}
