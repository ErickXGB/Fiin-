import { useEffect, useState } from 'react';
import { Preferences } from '@capacitor/preferences';

const cardCls = 'rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';

function Toggle({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-rose-900' : 'bg-zinc-300 dark:bg-zinc-700'}`}>
      <span className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold leading-none transition-transform ${on ? 'translate-x-6 text-rose-900' : 'translate-x-1 text-zinc-500'}`}>
        {on ? '✓' : '✕'}
      </span>
    </button>
  );
}

export default function BankDetectionCard() {
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [feeEnabled, setFeeEnabled] = useState(true);
  const [showDebugLog, setShowDebugLog] = useState(false);
  const [bankLog, setBankLog] = useState('');

  const loadBankLog = async () => {
    const { value } = await Preferences.get({ key: 'bank_listener_log' });
    setBankLog(value || 'Sin registros recientes');
  };

  const loadPrefs = async () => {
    const [auto, fee] = await Promise.all([
      Preferences.get({ key: 'fiin_auto_detect_enabled' }),
      Preferences.get({ key: 'fiin_interbank_fee_enabled' }),
    ]);
    setAutoEnabled(auto.value !== 'false');
    setFeeEnabled(fee.value !== 'false');
  };

  useEffect(() => {
    void loadBankLog();
    void loadPrefs();
  }, []);

  const toggleAuto = async (next: boolean) => {
    setAutoEnabled(next);
    await Preferences.set({ key: 'fiin_auto_detect_enabled', value: next ? 'true' : 'false' });
    if (next) openBankListenerSettings();
  };

  const toggleFee = async (next: boolean) => {
    setFeeEnabled(next);
    await Preferences.set({ key: 'fiin_interbank_fee_enabled', value: next ? 'true' : 'false' });
  };

  const openBankListenerSettings = () => {
    const native = (window as unknown as { FiinNative?: { openNotificationSettings?: () => void } }).FiinNative;
    if (native?.openNotificationSettings) native.openNotificationSettings();
  };

  return (
    <section className={cardCls}>
      <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Detección Automática Bancaria</h2>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        Fiin puede registrar automáticamente compras con tarjeta o transferencias al leer las notificaciones de tus apps bancarias.
      </p>
      <div className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800">
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Lectura automática de notificaciones</p>
            <button type="button" onClick={openBankListenerSettings}
              className="mt-1 text-[11px] font-medium text-rose-700 dark:text-rose-400">
              Permisos del sistema
            </button>
          </div>
          <Toggle on={autoEnabled} onChange={(next) => void toggleAuto(next)} label="Lectura automática de notificaciones" />
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Comisión interbancaria ($0.41)</p>
          <Toggle on={feeEnabled} onChange={(next) => void toggleFee(next)} label="Comisión interbancaria" />
        </div>
      </div>
      <button type="button" onClick={() => setShowDebugLog((value) => !value)}
        className="mt-3 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
        {showDebugLog ? 'Ocultar registro técnico' : 'Ver registro técnico'}
      </button>
      {showDebugLog && (
        <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Historial de eventos:</span>
            <button type="button" onClick={() => void loadBankLog()}
              className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
              Actualizar log
            </button>
          </div>
          <pre className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap break-all font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
            {bankLog || 'Sin actividad'}
          </pre>
        </div>
      )}
    </section>
  );
}
