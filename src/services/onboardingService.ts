import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { db } from './firebase';
import {
  isNewDevice, isNewFirebaseAccount, markDeviceOnboarded, resolveMode,
  type OnboardingMode, type OnboardingUser,
} from '../utils/onboardingState';

type NativeBridge = {
  isNotificationAccessGranted?: () => boolean;
  isBatteryUnrestricted?: () => boolean;
};

const native = () => (window as unknown as { FiinNative?: NativeBridge }).FiinNative;

export async function getOnboardingMode(user: OnboardingUser): Promise<OnboardingMode> {
  let completed = false;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    completed = snap.exists() && snap.data()?.onboardingCompleted === true;
  } catch {}
  const newAccount = isNewFirebaseAccount(user, completed);
  const newDevice = await isNewDevice();
  let permissionsMissing = false;
  if (Capacitor.isNativePlatform()) {
    const bridge = native();
    permissionsMissing = bridge?.isNotificationAccessGranted?.() !== true
      || bridge?.isBatteryUnrestricted?.() !== true;
  }
  return resolveMode(newAccount, newDevice, permissionsMissing);
}

export async function completeOnboarding(uid: string): Promise<void> {
  await setDoc(doc(db, 'users', uid), { onboardingCompleted: true }, { merge: true });
  await markDeviceOnboarded();
}
