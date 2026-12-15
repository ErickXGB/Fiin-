import { useEffect, useState, type ReactNode } from 'react';
import OnboardingGuide from './OnboardingGuide';
import { completeOnboarding, getOnboardingMode } from '../services/onboardingService';
import type { OnboardingMode, OnboardingUser } from '../utils/onboardingState';

interface OnboardingGateProps {
  user: OnboardingUser;
  children: ReactNode;
}

export default function OnboardingGate({ user, children }: OnboardingGateProps) {
  const [mode, setMode] = useState<OnboardingMode | null>(null);

  useEffect(() => {
    let active = true;
    setMode(null);
    getOnboardingMode(user)
      .then((next) => { if (active) setMode(next); })
      .catch(() => { if (active) setMode('none'); });
    return () => { active = false; };
  }, [user]);

  const finish = async () => {
    await completeOnboarding(user.uid);
    setMode('none');
  };

  return (
    <>
      {children}
      {mode && mode !== 'none' && <OnboardingGuide uid={user.uid} mode={mode} onComplete={finish} />}
    </>
  );
}
