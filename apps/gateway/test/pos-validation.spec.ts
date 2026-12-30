import { ValidationPipe } from '@nestjs/common';
import { it, expect } from 'vitest';
import { PosDto } from '../src/http/dto/purchase-intent.dto.js';
const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
const valid = {
  variantId: 'e784fe6b-58f5-485e-b747-d901249ffded',
  declarationAcknowledged: true,
  idempotencyKey: 'pos-key-test',
  amount: '25.50',
  paymentMethod: '微信',
};
const validate = (data: object): Promise<unknown> =>
  pipe.transform(data, { type: 'body', metatype: PosDto });
it('accepts a walk-in sale without an intent', async () => {
  await expect(validate(valid)).resolves.toMatchObject(valid);
});
it.each([
  { tenantId: 'tenant' },
  { userId: 'actor' },
  { amount: '0.001' },
  { amount: '-1' },
  { phone: '123' },
  { paymentMethod: 'unknown' },
  { declarationAcknowledged: false },
])('rejects invalid or untrusted POS fields %j', async (input) => {
  await expect(validate({ ...valid, ...input })).rejects.toMatchObject({ status: 400 });
});
