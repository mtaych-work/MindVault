import crypto from 'node:crypto';
import fs from 'node:fs';

const ALGORITHM = 'aes-256-gcm';
const PREFIX = 'v1';

/**
 * Loads the 32-byte key used to encrypt secrets at rest.
 * Priority: DEEPSTASH_SECRET_KEY env var, then a key file (created on first run).
 * With no key file (in-memory databases), a random per-process key is used.
 */
export function loadSecretKey(keyFile: string | null): Buffer {
  const fromEnv = process.env.DEEPSTASH_SECRET_KEY;
  if (fromEnv) return crypto.createHash('sha256').update(fromEnv).digest();
  if (!keyFile) return crypto.randomBytes(32);

  if (fs.existsSync(keyFile)) {
    return Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'base64');
  }
  const key = crypto.randomBytes(32);
  try {
    fs.writeFileSync(keyFile, key.toString('base64'), { flag: 'wx', mode: 0o600 });
    return key;
  } catch (err) {
    // Another process created the file first; use its key.
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
      return Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'base64');
    }
    throw err;
  }
}

export function encryptSecret(plain: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [PREFIX, iv.toString('base64'), tag.toString('base64'), data.toString('base64')].join(':');
}

/** Returns null if the value is not a valid ciphertext for this key. */
export function decryptSecret(value: string, key: Buffer): string | null {
  const parts = value.split(':');
  if (parts.length !== 4 || parts[0] !== PREFIX) return null;
  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(parts[1], 'base64'));
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}
