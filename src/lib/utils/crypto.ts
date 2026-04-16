import crypto from 'crypto'

const ALGORITHM = 'aes-256-cbc'
const KEY_HEX = process.env.NIK_ENCRYPTION_KEY!
const HMAC_SECRET = process.env.NIK_HMAC_SECRET!

function getKey(): Buffer {
  if (!KEY_HEX || KEY_HEX.length !== 64) {
    throw new Error('NIK_ENCRYPTION_KEY must be a 64-char hex string (32 bytes)')
  }
  return Buffer.from(KEY_HEX, 'hex')
}

/**
 * Encrypt NIK using AES-256-CBC.
 * Returns: "iv_hex:encrypted_hex"
 */
export function encryptNIK(nik: string): string {
  const key = getKey()
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(nik, 'utf8'), cipher.final()])
  return `${iv.toString('hex')}:${encrypted.toString('hex')}`
}

/**
 * Decrypt NIK from "iv_hex:encrypted_hex" format.
 */
export function decryptNIK(encryptedData: string): string {
  const [ivHex, encryptedHex] = encryptedData.split(':')
  if (!ivHex || !encryptedHex) throw new Error('Invalid encrypted NIK format')
  const key = getKey()
  const iv = Buffer.from(ivHex, 'hex')
  const encrypted = Buffer.from(encryptedHex, 'hex')
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}

/**
 * Hash NIK using HMAC-SHA256 for indexed duplicate checks.
 * This does NOT decrypt — used only for lookup/comparison.
 */
export function hashNIK(nik: string): string {
  if (!HMAC_SECRET) throw new Error('NIK_HMAC_SECRET is not set')
  return crypto.createHmac('sha256', HMAC_SECRET).update(nik).digest('hex')
}
