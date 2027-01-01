/**
 * PIN hashing for the local app lock. The PIN never leaves the device and is
 * stored as a salted hash (SHA-256 via Web Crypto, with a small fallback for
 * contexts where SubtleCrypto is unavailable, e.g. some file:// WebViews).
 */

export interface PinRecord {
  pinHash: string;
  pinSalt: string;
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function randomHex(bytes: number): string {
  const array = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < bytes; i += 1) array[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(array, (value) => value.toString(16).padStart(2, '0')).join('');
}

/** Small non-cryptographic digest used only when SubtleCrypto is missing. */
function fallbackHash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (
    (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')
  );
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `bloom:${salt}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest), (value) =>
        value.toString(16).padStart(2, '0'),
      ).join('');
    } catch {
      // fall through to the lightweight digest
    }
  }
  return fallbackHash(input);
}

export async function createPinRecord(pin: string): Promise<PinRecord> {
  const pinSalt = randomHex(16);
  const pinHash = await hashPin(pin, pinSalt);
  return { pinHash, pinSalt };
}

export async function verifyPin(pin: string, record: Partial<PinRecord>): Promise<boolean> {
  if (!record.pinHash || !record.pinSalt) return false;
  const candidate = await hashPin(pin, record.pinSalt);
  return candidate === record.pinHash;
}
