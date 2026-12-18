import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** One account's details. */
export class UserIdQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId!: number;
}
