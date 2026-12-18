import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { UpdatePhoneDto } from './update-phone.dto';

function parse(phone: unknown) {
  const dto = plainToInstance(UpdatePhoneDto, { phone });
  return { dto, errors: validateSync(dto).map((e) => e.property) };
}

describe('UpdatePhoneDto', () => {
  it.each([
    ['010-1234-5678', '01012345678'],
    ['01012345678', '01012345678'],
    [' 010 1234 5678 ', '01012345678'],
    ['011-123-4567', '0111234567'],
  ])('accepts %s as %s', (input, stored) => {
    const { dto, errors } = parse(input);
    expect(errors).toEqual([]);
    expect(dto.phone).toBe(stored);
  });

  it.each([
    ['too short', '010-123-45'],
    ['too long', '010-1234-56789'],
    ['not mobile', '02-123-4567'],
    ['letters', '010-abcd-5678'],
    ['empty', ''],
    ['a number', 1012345678],
  ])('rejects a phone that is %s', (_case, phone) => {
    expect(parse(phone).errors).toEqual(['phone']);
  });
});
