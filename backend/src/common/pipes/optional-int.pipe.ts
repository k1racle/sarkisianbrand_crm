import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class OptionalIntPipe implements PipeTransform<unknown, number | undefined> {
  transform(value: unknown) {
    if (value === undefined || value === null || value === '' || (typeof value === 'number' && !Number.isFinite(value))) return undefined;
    if (!['string', 'number'].includes(typeof value) || !/^-?\d+$/.test(String(value))) throw new BadRequestException('Параметр должен быть целым числом');
    return Number(value);
  }
}
