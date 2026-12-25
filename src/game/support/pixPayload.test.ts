import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPixBrCode,
  computeCrc16Ccitt,
  CREATOR_KOFI_URL,
  CREATOR_PIX_KEY,
} from './pixPayload';

test('computeCrc16Ccitt matches standard EMVCo test vector', () => {
  // Standard CRC-16/CCITT-FALSE check value for "123456789" is 0x29B1
  assert.equal(computeCrc16Ccitt('123456789'), '29B1');
});

test('buildPixBrCode produces a valid BACEN Pix EMV payload with correct CRC16', () => {
  const freeAmount = buildPixBrCode();
  assert.ok(freeAmount.startsWith('000201'), 'Must start with EMV Payload Format Indicator 000201');
  assert.ok(freeAmount.includes('br.gov.bcb.pix'), 'Must include BACEN Pix GUI');
  assert.ok(freeAmount.includes(CREATOR_PIX_KEY), 'Must embed creator Pix key');
  assert.ok(freeAmount.includes('5303986'), 'Must specify BRL currency 986');
  assert.ok(freeAmount.includes('5802BR'), 'Must specify BR country code');
  assert.ok(freeAmount.includes('62070503***'), 'Must include static txid ***');
  assert.ok(!freeAmount.includes('5405'), 'Free-amount Pix omits field 54');

  const body = freeAmount.slice(0, -4);
  const crc = freeAmount.slice(-4);
  assert.equal(crc, computeCrc16Ccitt(body), 'Trailing 4 hex characters must match CRC16');

  const fixedAmount = buildPixBrCode({ amountBrl: 10 });
  assert.ok(fixedAmount.includes('540510.00'), 'Fixed amount must encode field 54 with 2 decimals');
  assert.equal(
    fixedAmount.slice(-4),
    computeCrc16Ccitt(fixedAmount.slice(0, -4)),
    'Fixed amount payload CRC16 must match'
  );
  assert.equal(CREATOR_KOFI_URL, 'https://ko-fi.com/profalexsilvadm');
});
