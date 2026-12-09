import { BadRequestException } from '@nestjs/common';
import { OptionalIntPipe } from './optional-int.pipe';

describe('OptionalIntPipe', () => {
  it.each([undefined, null, '', Number.NaN, Number.POSITIVE_INFINITY])('treats absent or implicit NaN value as omitted: %s', value => {
    expect(new OptionalIntPipe().transform(value)).toBeUndefined();
  });
  it.each([['5', 5], [5, 5], ['0', 0], ['-2', -2]])('parses integer input %s', (value, expected) => {
    expect(new OptionalIntPipe().transform(value)).toBe(expected);
  });
  it.each(['abc', '1.5', {}, [], true])('rejects non-integer input: %j', value => {
    expect(() => new OptionalIntPipe().transform(value)).toThrow(BadRequestException);
  });
});
