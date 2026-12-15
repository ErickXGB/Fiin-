import { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import OnboardingAccountsStep, { type AccountsStepHandle } from './OnboardingAccountsStep';

type Mode = 'full' | 'device-permissions';

interface OnboardingGuideProps {
  uid: string;
  mode: Mode;
  onComplete: () => void | Promise<void>;
}

type Step = { title: string; body: string; permissions?: boolean; theme?: boolean };

const BANK_STEP: Step = {
  title: 'Lectura automática bancaria',
  body: 'Activa la lectura de notificaciones de Produbanco, Google Wallet/Pay, Deuna y Payphone. Fiin detecta consumos, retiros de cajero a Billetera y aplica la comisión interbancaria de $0.41. Usa los botones para conceder acceso a notificaciones y quitar la restricción de batería.',
  permissions: true,
};

const STEPS: Step[] = [
  { title: 'Cuentas y saldos iniciales', body: 'Activa tus cuentas rápidas o agrega otro banco con su saldo inicial. Solo se guardan las cuentas nuevas.' },
  { title: 'Botón + con voz y cámara', body: 'Usa el Speed Dial del botón + para registrar un movimiento manual, dictar una nota de voz o escanear una factura o recibo con la cámara.' },
  { title: 'Movimientos por semana', body: 'En Movimientos verás los gastos agrupados por semana y ordenados por hora. Toca cualquier fila para abrir la vista previa expandida con fondo desenfocado.' },
  { title: 'Plan y metas', body: 'Define límites mensuales y metas de presupuesto por categoría para controlar tu plan.' },
  BANK_STEP,
  { title: 'Comercios y apariencia', body: 'Fiin limpia automáticamente los nombres de comercios como ALESSA o The Smart Roll. También puedes cambiar entre Modo Oscuro y Modo Claro.', theme: true },
];

const native = () => (window as unknown as {
  FiinNative?: { openNotificationAccessDirect?: () => void; requestUnrestrictedBattery?: () => void };
}).FiinNative;

export default function OnboardingGuide({ uid, mode, onComplete }: OnboardingGuideProps) {
  const steps = mode === 'device-permissions' ? [BANK_STEP] : STEPS;
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('theme') as 'dark' | 'light') || 'dark');
  const accountsRef = useRef<AccountsStepHandle>(null);
  const current = steps[step] ?? STEPS[0]!;
  const last = step === steps.length - 1;
  const displayStep = mode === 'device-permissions' ? 5 : step + 1;
  const totalSteps = mode === 'device-permissions' ? STEPS.length : steps.length;

  const finish = async () => {
    if (saving) return;
    setSaving(true);
    try { await onComplete(); } catch { /* mantiene la guía abierta si falla el guardado */ } finally { setSaving(false); }
  };

  const next = async () => {
    if (saving) return;
    if (last) { await finish(); return; }
    if (mode === 'full' && step === 0) {
      setSaving(true);
      try { await accountsRef.current?.save(); setStep(1); } catch { /* error visible en el formulario */ } finally { setSaving(false); }
      return;
    }
    setStep(step + 1);
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <div role="dialog" aria-modal="true" aria-label="Guía de uso"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-rose-900/30 bg-white p-5 text-zinc-900 shadow-2xl dark:border-rose-900/50 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-900 dark:text-rose-400">Paso {displayStep} de {totalSteps}</p>
          <button type="button" onClick={() => void finish()} disabled={saving}
            className="rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60">Omitir</button>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-rose-900 transition-all duration-300" style={{ width: `${(displayStep / totalSteps) * 100}%` }} />
        </div>
        <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-900 text-lg font-bold text-white">{displayStep}</div>
        <h2 className="mt-4 text-xl font-semibold">{current.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{current.body}</p>
        {mode === 'full' && step === 0 && <OnboardingAccountsStep ref={accountsRef} uid={uid} />}
        {current.permissions && Capacitor.isNativePlatform() && (
          <div className="mt-4 grid gap-2">
            <button type="button" onClick={() => native()?.openNotificationAccessDirect?.()}
              className="h-10 rounded-xl bg-rose-900 text-xs font-semibold text-white hover:bg-rose-800">Permitir notificaciones</button>
            <button type="button" onClick={() => native()?.requestUnrestrictedBattery?.()}
              className="h-10 rounded-xl bg-rose-900 text-xs font-semibold text-white hover:bg-rose-800">Batería sin restricciones</button>
          </div>
        )}
        {current.theme && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
            <div>
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Modo Oscuro</p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{theme === 'dark' ? 'Activado' : 'Desactivado'}</p>
            </div>
            <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Modo Oscuro"
              onClick={toggleTheme}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${theme === 'dark' ? 'bg-rose-900 hover:bg-rose-800' : 'bg-zinc-300 dark:bg-zinc-700'}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold leading-none transition-transform ${theme === 'dark' ? 'translate-x-6 text-rose-900' : 'translate-x-1 text-zinc-500'}`}>
                {theme === 'dark' ? '✓' : '✕'}
              </span>
            </button>
          </div>
        )}
        <div className="mt-6 flex items-center gap-2">
          <button type="button" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0 || saving}
            className="h-11 rounded-xl bg-rose-900 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40">Atrás</button>
          <button type="button" onClick={() => void next()} disabled={saving}
            className="h-11 flex-1 rounded-xl bg-rose-900 text-sm font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-60">
            {saving ? 'Guardando…' : last ? 'Empezar' : 'Siguiente'}
          </button>
        </div>
      </div>
    </div>
  );
}
