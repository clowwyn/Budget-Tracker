import { Capacitor } from '@capacitor/core';
import { BiometryType, NativeBiometric } from '@capgo/capacitor-native-biometric';

const ENABLED_KEY = 'bloom-biometric-enabled';
const CREDENTIAL_KEY = 'bloom-webauthn-credential';

export interface BiometricSupport {
  supported: boolean;
  label: string;
  native: boolean;
}

export interface BiometricResult {
  ok: boolean;
  cancelled?: boolean;
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // private mode / storage unavailable
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function nativeLabel(type: BiometryType): string {
  switch (type) {
    case BiometryType.FINGERPRINT:
      return 'fingerprint';
    case BiometryType.FACE_ID:
    case BiometryType.FACE_AUTHENTICATION:
      return 'face unlock';
    case BiometryType.TOUCH_ID:
      return 'Touch ID';
    case BiometryType.IRIS_AUTHENTICATION:
      return 'iris';
    case BiometryType.MULTIPLE:
      return 'biometrics';
    default:
      return 'biometrics';
  }
}

/** Is biometric unlock offered by this device/browser? */
export async function getBiometricSupport(): Promise<BiometricSupport> {
  if (typeof window === 'undefined') return { supported: false, label: 'biometrics', native: false };

  if (Capacitor.isNativePlatform()) {
    try {
      const result = await NativeBiometric.isAvailable({ useFallback: false });
      return {
        supported: Boolean(result.isAvailable),
        label: nativeLabel(result.biometryType),
        native: true,
      };
    } catch {
      return { supported: false, label: 'biometrics', native: true };
    }
  }

  try {
    const secure = window.isSecureContext;
    const hasApi =
      typeof PublicKeyCredential !== 'undefined' &&
      typeof navigator.credentials !== 'undefined' &&
      typeof navigator.credentials.create === 'function';
    if (!secure || !hasApi) return { supported: false, label: 'biometrics', native: false };
    const available =
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
        ? await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        : false;
    return { supported: Boolean(available), label: 'biometrics', native: false };
  } catch {
    return { supported: false, label: 'biometrics', native: false };
  }
}

/** True when biometric unlock has been opted in on this device. */
export function isBiometricEnabled(): boolean {
  if (read(ENABLED_KEY) !== '1') return false;
  if (!Capacitor.isNativePlatform() && !read(CREDENTIAL_KEY)) return false;
  return true;
}

/**
 * Ask the user to confirm biometrics, then persist the local opt-in.
 * Native Android uses BiometricPrompt; the web uses a platform WebAuthn passkey.
 */
export async function enableBiometrics(displayName: string): Promise<BiometricResult> {
  if (Capacitor.isNativePlatform()) {
    try {
      await NativeBiometric.verifyIdentity({
        title: 'Enable biometric unlock',
        subtitle: 'Confirm it is you to unlock Bloom with biometrics',
        reason: 'Confirm your identity to enable biometric unlock',
        negativeButtonText: 'Cancel',
        useFallback: false,
      });
      write(ENABLED_KEY, '1');
      return { ok: true };
    } catch {
      return { ok: false, cancelled: true };
    }
  }

  try {
    if (
      !window.isSecureContext ||
      typeof PublicKeyCredential === 'undefined' ||
      typeof navigator.credentials === 'undefined'
    ) {
      return { ok: false };
    }
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32) as BufferSource,
        rp: { name: 'Bloom Budget' },
        user: {
          id: randomBytes(16) as BufferSource,
          name: 'bloom-local',
          displayName: displayName.trim() || 'Bloom user',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        timeout: 60_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;
    if (!credential) return { ok: false, cancelled: true };
    write(CREDENTIAL_KEY, bytesToBase64Url(new Uint8Array(credential.rawId)));
    write(ENABLED_KEY, '1');
    return { ok: true };
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    return { ok: false, cancelled: name === 'NotAllowedError' || name === 'AbortError' };
  }
}

/** Run the biometric prompt. Callers fall back to the PIN keypad on failure. */
export async function verifyBiometrics(): Promise<BiometricResult> {
  if (!isBiometricEnabled()) return { ok: false };

  if (Capacitor.isNativePlatform()) {
    try {
      await NativeBiometric.verifyIdentity({
        title: 'Unlock Bloom Budget',
        subtitle: 'Use your fingerprint or face',
        reason: 'Unlock Bloom Budget',
        negativeButtonText: 'Use PIN',
        useFallback: false,
      });
      return { ok: true };
    } catch {
      return { ok: false, cancelled: true };
    }
  }

  const credentialId = read(CREDENTIAL_KEY);
  if (!credentialId) return { ok: false };
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32) as BufferSource,
        allowCredentials: [
          {
            id: base64UrlToBytes(credentialId) as BufferSource,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return { ok: Boolean(assertion) };
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    return { ok: false, cancelled: name === 'NotAllowedError' || name === 'AbortError' };
  }
}

/** Remove the local biometric opt-in (used by Settings and Reset app). */
export function disableBiometrics() {
  write(ENABLED_KEY, null);
  write(CREDENTIAL_KEY, null);
}
