import { useState, type FormEvent } from 'react';
import type { Account } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface PaymentModalProps {
  kind: 'goal' | 'debt';
  title: string;
  remaining?: number;
  initialAmount?: number;
  accounts: Account[];
  onClose: () => void;
  onSubmit: (amount: number, accountId: string, full: boolean) => Promise<void> | void;
}

const field =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

export default function PaymentModal({
  kind, title, remaining = 0, initialAmount, accounts, onClose, onSubmit,
}: PaymentModalProps) {
  const [amount, setAmount] = useState(initialAmount && initialAmount > 0 ? initialAmount.toFixed(2) : '');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [full, setFull] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const value = full ? remaining : Number(amount.replace(',', '.'));
    if (!(value > 0) || !accountId) return;
    setSaving(true);
    setError('');
    try {
      await onSubmit(value, accountId, full);
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'No se pudo registrar el movimiento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
      onClick={onClose} role="presentation">
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-5 pb-8 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-3xl sm:pb-5">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {kind === 'goal' ? 'Mueve dinero hacia tu meta.' : `Saldo restante: ${formatCurrency(remaining)}`}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800">
            ×
          </button>
        </div>

        {kind === 'debt' && (
          <label className="mt-4 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input type="checkbox" checked={full} onChange={(e) => {
              setFull(e.target.checked);
              setAmount(e.target.checked ? String(remaining) : initialAmount ? initialAmount.toFixed(2) : '');
            }} className="h-4 w-4 accent-emerald-500" />
            Pago total
          </label>
        )}

        <label className="mt-4 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Monto</span>
          <input type="number" min="0" step="0.01" inputMode="decimal" disabled={full}
            value={full ? String(remaining) : amount} onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00" className={field} />
        </label>

        <label className="mt-3 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Cuenta de origen</span>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {formatCurrency(account.balance)}
              </option>
            ))}
          </select>
        </label>

        {accounts.length === 0 && (
          <p className="mt-3 text-sm text-red-500 dark:text-red-400">No hay cuentas disponibles.</p>
        )}
        {error && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500 dark:text-red-400">{error}</p>}

        <button type="submit" disabled={saving || accounts.length === 0 || !(full ? remaining > 0 : Number(amount.replace(',', '.')) > 0)}
          className="mt-5 h-12 w-full rounded-2xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:opacity-40 dark:bg-rose-800 dark:hover:bg-rose-700">
          {saving ? 'Guardando…' : kind === 'goal' ? 'Abonar' : full ? 'Pagar totalidad' : 'Registrar pago'}
        </button>
      </form>
    </div>
  );
}
