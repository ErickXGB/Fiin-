import { useEffect, useState } from 'react';

type FiinNativeBridge = {
  isNotificationAccessGranted?: () => boolean;
  isBatteryUnrestricted?: () => boolean;
  openNotificationAccessDirect?: () => void;
  requestUnrestrictedBattery?: () => void;
};

const bridge = () => (window as unknown as { FiinNative?: FiinNativeBridge }).FiinNative;

export default function NotificationSetupCard() {
  const [granted, setGranted] = useState(() => bridge()?.isNotificationAccessGranted?.() === true);
  const [batteryFree, setBatteryFree] = useState(() => bridge()?.isBatteryUnrestricted?.() === true);

  useEffect(() => {
    const refresh = () => {
      const native = bridge();
      setGranted(native?.isNotificationAccessGranted?.() === true);
      setBatteryFree(native?.isBatteryUnrestricted?.() === true);
    };
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  if (granted && batteryFree) return null;

  const btn = 'h-10 rounded-xl px-3 text-xs font-semibold transition-colors';
  const pending = 'bg-rose-900 text-white hover:bg-rose-800';
  const ready = 'bg-rose-900/10 text-rose-900 dark:text-rose-200';

  return (
    <section className="rounded-2xl border border-rose-900/20 bg-rose-900/5 p-4 dark:border-rose-800/40 dark:bg-rose-950/30">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-900 text-[11px] font-bold text-white">!</span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-rose-950 dark:text-rose-100">Configuración rápida en 2 toques</h3>
          <p className="mt-0.5 text-xs text-rose-800/80 dark:text-rose-200/80">
            Habilita el acceso a notificaciones y la batería sin restricciones para que Fiin registre movimientos en segundo plano.
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" onClick={() => bridge()?.openNotificationAccessDirect?.()}
          className={`${btn} ${granted ? ready : pending}`}>1. Permitir notificaciones</button>
        <button type="button" onClick={() => bridge()?.requestUnrestrictedBattery?.()}
          className={`${btn} ${batteryFree ? ready : pending}`}>2. Batería sin restricciones</button>
      </div>
    </section>
  );
}
