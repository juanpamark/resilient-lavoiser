import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ENCRYPTION_VERSION = 'enc:v1';
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

function resolveKeyBuffer(rawSecret?: string): Buffer {
  const secret = rawSecret || process.env.CHANNEL_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || secret.trim().length < 16) {
    throw new Error(
      'Missing CHANNEL_ENCRYPTION_KEY (minimum 16 chars; recommended 32-byte base64/hex secret) for AES-256-GCM encryption.'
    );
  }

  const trimmed = secret.trim();
  // Accept exact 64-char hex (32 bytes)
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  // Otherwise derive a deterministic 256-bit key via SHA-256
  return createHash('sha256').update(trimmed, 'utf8').digest();
}

export class TokenCrypto {
  /**
   * Encrypts a sensitive credential (such as a Meta WhatsApp System User Token)
   * using AES-256-GCM with a random 96-bit IV and 128-bit authentication tag.
   */
  static encrypt(plainText: string, secretOverride?: string): string {
    if (!plainText || !plainText.trim()) {
      throw new Error('Cannot encrypt an empty token.');
    }

    // Idempotent guard if already encrypted
    if (plainText.startsWith(`${ENCRYPTION_VERSION}:`)) {
      return plainText;
    }

    const key = resolveKeyBuffer(secretOverride);
    const iv = randomBytes(IV_LENGTH_BYTES);
    const cipher = createCipheriv('aes-256-gcm', key, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });

    const encrypted = Buffer.concat([
      cipher.update(plainText, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return [
      ENCRYPTION_VERSION,
      iv.toString('base64'),
      authTag.toString('base64'),
      encrypted.toString('base64'),
    ].join(':');
  }

  /**
   * Decrypts an AES-256-GCM encrypted credential (`enc:v1:<iv>:<tag>:<ciphertext>`).
   */
  static decrypt(payload: string, secretOverride?: string): string {
    if (!payload) {
      throw new Error('Cannot decrypt an empty payload.');
    }

    if (!payload.startsWith(`${ENCRYPTION_VERSION}:`)) {
      throw new Error('Unsupported or unencrypted credential format; expected enc:v1 prefix.');
    }

    const parts = payload.split(':');
    if (parts.length !== 5) {
      throw new Error('Malformed encrypted credential payload.');
    }

    const [, , ivB64, tagB64, cipherB64] = parts;
    if (!ivB64 || !tagB64 || !cipherB64) {
      throw new Error('Incomplete encrypted credential components.');
    }

    const key = resolveKeyBuffer(secretOverride);
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(tagB64, 'base64');
    const cipherText = Buffer.from(cipherB64, 'base64');

    if (iv.length !== IV_LENGTH_BYTES || authTag.length !== AUTH_TAG_LENGTH_BYTES) {
      throw new Error('Invalid IV or authentication tag length in encrypted credential.');
    }

    const decipher = createDecipheriv('aes-256-gcm', key, iv, {
      authTagLength: AUTH_TAG_LENGTH_BYTES,
    });
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(cipherText),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }

  /**
   * Masks a secret token for safe UI display (e.g., "EAAB...9x2Q")
   */
  static mask(token: string): string {
    const clean = token.trim();
    if (clean.length <= 12) return '••••••••';
    return `${clean.slice(0, 6)}••••••••${clean.slice(-4)}`;
  }
}
