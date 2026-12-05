// src/utils/rememberMe.ts
// Biometric-gated "Remember Me" credential vault. Bare RN can use
// react-native-keychain directly (the SecureStore + LocalAuthentication split
// in the Expo version only existed because Expo Go couldn't run Keychain's
// native code) — Keychain does both storage AND the native auth challenge in
// one call, gated by accessControl on the stored item itself.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

const ACCOUNTS_LIST_KEY = 'ali_academy_accounts_list';

function accountKey(email: string): string {
  return `ali_academy_account_${email.toLowerCase().trim().replace(/[^a-z0-9]/g, '_')}`;
}

export async function getSavedAccounts(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_LIST_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

async function persistAccountsList(accounts: string[]): Promise<void> {
  await AsyncStorage.setItem(ACCOUNTS_LIST_KEY, JSON.stringify(accounts));
}

export async function isAccountSaved(email: string): Promise<boolean> {
  const accounts = await getSavedAccounts();
  return accounts.includes(email.toLowerCase().trim());
}

// Write is silent (no biometric at save time) — the confirm step right after
// (confirmSavedCredentials) is what proves the device owner can read it back.
//
// If the device has real security (biometry or a passcode), the item is
// saved gated behind BIOMETRY_ANY_OR_DEVICE_PASSCODE, so every future read
// re-triggers the OS's native prompt. If the device has neither, the gated
// write itself fails, and we fall back to a plain (ungated) write — reads of
// that item never prompt, matching "Easy Login" on devices with no
// authentication set up at all.
export async function saveRememberedCredentials(
  email: string,
  password: string,
): Promise<boolean> {
  const key = email.toLowerCase().trim();
  try {
    try {
      await Keychain.setGenericPassword(key, password, {
        service: accountKey(key),
        accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } catch {
      await Keychain.setGenericPassword(key, password, { service: accountKey(key) });
    }

    const accounts = await getSavedAccounts();
    if (!accounts.includes(key)) {
      await persistAccountsList([...accounts, key]);
    }
    return true;
  } catch {
    await Keychain.resetGenericPassword({ service: accountKey(key) }).catch(() => {});
    return false;
  }
}

export type AuthFailureReason = 'cancelled' | 'lockout' | 'no_authenticator' | 'not_found' | 'unknown';

function classifyAuthError(error: unknown): AuthFailureReason {
  const message = String((error as Error)?.message ?? error ?? '').toLowerCase();
  if (message.includes('cancel')) return 'cancelled';
  if (message.includes('lockout') || message.includes('too many attempts') || message.includes('locked')) return 'lockout';
  if (message.includes('not available') || message.includes('not enrolled') || message.includes('passcode') && message.includes('not set')) {
    return 'no_authenticator';
  }
  return 'unknown';
}

export type ConfirmResult = { ok: true } | { ok: false; reason: AuthFailureReason };

// Asks the device for whatever it has configured — Face ID, fingerprint, or a
// plain device passcode — same as Sanid. The stored item's own accessControl
// (set in saveRememberedCredentials) determines whether this prompts at all:
// devices with nothing configured wrote an ungated item, so this reads it
// straight through with no prompt.
export async function confirmSavedCredentials(email: string): Promise<ConfirmResult> {
  const key = email.toLowerCase().trim();
  try {
    const result = await Keychain.getGenericPassword({
      service: accountKey(key),
      authenticationPrompt: { title: 'Confirm to enable Remember Me' },
    });
    if (!result) return { ok: false, reason: 'not_found' };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: classifyAuthError(error) };
  }
}

export type ReadResult =
  | { ok: true; email: string; password: string }
  | { ok: false; reason: AuthFailureReason };

// Same device-native prompt as confirmSavedCredentials, fired every time a
// saved account is used — Face ID / fingerprint / passcode, whatever that
// phone has set up. Devices with no security configured at all skip straight
// to "Easy Login" with no prompt (see saveRememberedCredentials above).
export async function loadCredentialsForAccount(email: string): Promise<ReadResult> {
  const key = email.toLowerCase().trim();
  try {
    const result = await Keychain.getGenericPassword({
      service: accountKey(key),
      authenticationPrompt: { title: 'Sign in' },
    });
    if (!result) return { ok: false, reason: 'not_found' };

    return { ok: true, email: key, password: result.password };
  } catch (error) {
    return { ok: false, reason: classifyAuthError(error) };
  }
}

export async function removeAccount(email: string): Promise<void> {
  const key = email.toLowerCase().trim();
  await Keychain.resetGenericPassword({ service: accountKey(key) }).catch(() => {});
  const accounts = await getSavedAccounts();
  await persistAccountsList(accounts.filter(a => a !== key));
}

export async function clearAllAccounts(): Promise<void> {
  const accounts = await getSavedAccounts();
  await Promise.all(accounts.map(e => Keychain.resetGenericPassword({ service: accountKey(e) }).catch(() => {})));
  await AsyncStorage.removeItem(ACCOUNTS_LIST_KEY);
}

export type BiometricKind = 'faceId' | 'fingerprint' | 'iris' | 'biometric';

export interface BiometricCapability {
  kind: BiometricKind;
  label: string; // "Face ID" | "Fingerprint" | "Iris" | "Biometric"
}

// Cosmetic probe only — picks the button label ("Sign in with Face ID" vs.
// "Fingerprint" vs. a generic fallback). It does NOT gate whether the device
// gets prompted: confirmSavedCredentials/loadCredentialsForAccount always ask
// the OS directly via the stored item's own accessControl.
export async function getBiometricCapability(): Promise<BiometricCapability | null> {
  try {
    const biometryType = await Keychain.getSupportedBiometryType();
    if (!biometryType) return null;

    switch (biometryType) {
      case Keychain.BIOMETRY_TYPE.FACE_ID:
      case Keychain.BIOMETRY_TYPE.FACE:
        return { kind: 'faceId', label: 'Face ID' };
      case Keychain.BIOMETRY_TYPE.TOUCH_ID:
        return { kind: 'fingerprint', label: 'Touch ID' };
      case Keychain.BIOMETRY_TYPE.FINGERPRINT:
        return { kind: 'fingerprint', label: 'Fingerprint' };
      case Keychain.BIOMETRY_TYPE.IRIS:
        return { kind: 'iris', label: 'Iris' };
      default:
        return { kind: 'biometric', label: 'Biometric' };
    }
  } catch {
    return null;
  }
}
