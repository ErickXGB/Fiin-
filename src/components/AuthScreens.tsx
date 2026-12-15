import { useState } from 'react';

export const Spinner = () => (
  <div className="flex min-h-dvh items-center justify-center bg-zinc-50 dark:bg-zinc-950">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-zinc-300 border-t-emerald-500 dark:border-zinc-700 dark:border-t-emerald-400" />
  </div>
);

export function LoginScreen({ onLogin }: { onLogin: () => Promise<void> }) {
  const [error, setError] = useState('');
  const handleLogin = async () => {
    setError('');
    try { await onLogin(); } catch { setError('No se pudo iniciar sesión. Intenta de nuevo.'); }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-zinc-50 px-6 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500 text-4xl font-bold text-white shadow-lg shadow-emerald-500/20">$</div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Finanzas</h1>
      <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">Gastos, ingresos y presupuestos semanales y mensuales en USD.</p>
      <button type="button" onClick={() => void handleLogin()}
        className="mt-10 h-14 w-full max-w-xs rounded-2xl bg-zinc-900 text-base font-semibold text-white shadow-sm active:scale-95 dark:bg-white dark:text-zinc-950">
        Continuar con Google
      </button>
      {error && <p className="mt-4 text-sm text-red-500 dark:text-red-400">{error}</p>}
    </main>
  );
}
