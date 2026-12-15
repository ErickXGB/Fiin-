import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export type OnboardingMode = 'full' | 'device-permissions' | 'none';

export type OnboardingUser = {
  uid: string;
  metadata?: { creationTime?: string; lastSignInTime?: string };
};

const DEVICE_KEY = 'fiin_device_onboarded_v1';

export function isNewFirebaseAccount(user: OnboardingUser, onboardingCompleted = false): boolean {
  if (onboardingCompleted) return false;
  const created = Date.parse(user.metadata?.creationTime ?? '');
  const last = Date.parse(user.metadata?.lastSignInTime ?? '');
  if (Number.isFinite(created) && Number.isFinite(last) && Math.abs(last - created) < 15000) return true;
  return !onboardingCompleted;
}

export async function isNewDevice(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { value } = await Preferences.get({ key: DEVICE_KEY });
      return value !== 'true';
    }
  } catch {}
  return localStorage.getItem(DEVICE_KEY) !== 'true';
}

export async function markDeviceOnboarded(): Promise<void> {
  try { await Preferences.set({ key: DEVICE_KEY, value: 'true' }); } catch {}
  localStorage.setItem(DEVICE_KEY, 'true');
}

export function resolveMode(newAccount: boolean, newDevice: boolean, permissionsMissing: boolean): OnboardingMode {
  if (newAccount) return 'full';
  if (newDevice || permissionsMissing) return 'device-permissions';
  return 'none';
}
