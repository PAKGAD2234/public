/**
 * PromptPay QR payload (Thai QR / EMVCo) with a fixed amount.
 * Money goes straight to the account linked to the PromptPay ID: no gateway, no fee.
 * id: mobile number (10 digits, 0xxxxxxxxx), citizen / tax ID (13 digits) or e-wallet ID (15 digits).
 */

const tlv = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value

function crc16(s: string) {
  let crc = 0xffff
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function normalizePromptPayId(raw: string): string | null {
  const d = raw.replace(/\D/g, '')
  if (/^0\d{9}$/.test(d) || /^\d{13}$/.test(d) || /^\d{15}$/.test(d)) return d
  return null
}

export function promptPayPayload(rawId: string, amountThb?: number): string {
  const id = normalizePromptPayId(rawId)
  if (!id) throw new Error('เลขพร้อมเพย์ไม่ถูกต้อง')
  const account = id.length === 10
    ? tlv('01', ('0066' + id.slice(1)).padStart(13, '0')) // mobile → 0066xxxxxxxxx
    : id.length === 13 ? tlv('02', id) : tlv('03', id)
  const parts = [
    tlv('00', '01'),
    tlv('01', amountThb ? '12' : '11'), // 12 = one-time QR with amount
    tlv('29', tlv('00', 'A000000677010111') + account),
    tlv('58', 'TH'),
    tlv('53', '764'),
    ...(amountThb ? [tlv('54', amountThb.toFixed(2))] : []),
  ]
  const body = parts.join('') + '6304'
  return body + crc16(body)
}

/** Shown to customers so they can double-check the receiver (e.g. 08x-xxx-1234). */
export function maskPromptPayId(rawId: string): string {
  const id = normalizePromptPayId(rawId) ?? ''
  if (id.length === 10) return `${id.slice(0, 3)}-xxx-${id.slice(6)}`
  return `${id.slice(0, 1)}-xxxx-xxxxx-${id.slice(-3, -1)}-${id.slice(-1)}`
}
