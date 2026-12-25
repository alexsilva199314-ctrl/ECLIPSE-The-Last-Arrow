export const CREATOR_PIX_KEY = '92060978220';
export const CREATOR_PIX_RECIPIENT = 'PROF ALEXSILVA DM';
export const CREATOR_PIX_CITY = 'BRASIL';
export const CREATOR_KOFI_URL = 'https://ko-fi.com/profalexsilvadm';
export const CREATOR_KOFI_DISPLAY = 'ko-fi.com/profalexsilvadm';

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Computes EMVCo / BACEN Pix CRC-16/CCITT-FALSE (polynomial 0x1021, init 0xFFFF).
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function sanitizeAscii(input: string, maxLength: number): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, '')
    .trim()
    .slice(0, maxLength)
    .toUpperCase();
}

export interface PixPayloadOptions {
  pixKey?: string;
  recipientName?: string;
  city?: string;
  amountBrl?: number | null;
  txid?: string;
}

/**
 * Generates a valid BACEN Static Pix BR Code (EMV QRCPS-MPM) string
 * ready for both QR Code scanning and "Pix Copia e Cola".
 */
export function buildPixBrCode(options: PixPayloadOptions = {}): string {
  const key = (options.pixKey ?? CREATOR_PIX_KEY).trim();
  const recipient = sanitizeAscii(options.recipientName ?? CREATOR_PIX_RECIPIENT, 25) || 'CREATOR';
  const city = sanitizeAscii(options.city ?? CREATOR_PIX_CITY, 15) || 'BRASIL';
  const txid = (options.txid ?? '***').trim().slice(0, 25) || '***';

  const merchantAccountInfo = tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', key));
  const amountPart =
    typeof options.amountBrl === 'number' && Number.isFinite(options.amountBrl) && options.amountBrl > 0
      ? tlv('54', options.amountBrl.toFixed(2))
      : '';
  const additionalData = tlv('62', tlv('05', txid));

  const withoutCrc =
    tlv('00', '01') +
    merchantAccountInfo +
    tlv('52', '0000') +
    tlv('53', '986') +
    amountPart +
    tlv('58', 'BR') +
    tlv('59', recipient) +
    tlv('60', city) +
    additionalData +
    '6304';

  return `${withoutCrc}${computeCrc16Ccitt(withoutCrc)}`;
}
