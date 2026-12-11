import { useState, type FormEvent } from 'react';
import type { Account, RecurringExpense } from '../types/finance';

type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt'>;

interface RecurringExpenseModalProps {
  expense?: RecurringExpense;
  accounts: Account[];
  onClose: () => void;
  onSave: (data: RecurringInput) => Promise<unknown> | void;
}

const field =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

const CATEGORIES = ['Servicios', 'Hogar', 'Ocio', 'Otros'];

const REMINDERS = [
  { value: 0, label: 'El mismo día' },
  { value: 1, label: '1 día antes' },
  { value: 3, label: '3 días antes' },
];

export default function RecurringExpenseModal({
  expense, accounts, onClose, onSave,
}: RecurringExpenseModalProps) {
  const [title, setTitle] = useState(expense?.title ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [category, setCategory] = useState(expense?.category ?? 'Servicios');
  const [billingDay, setBillingDay] = useState(expense ? String(expense.billingDay) : '');
  const [accountId, setAccountId] = useState(expense?.accountId ?? accounts[0]?.id ?? '');
  const [reminder, setReminder] = useState(expense?.reminderDaysBefore ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const amountValue = Number(amount.replace(',', '.'));
  const dayValue = Number(billingDay);
  const validDay = Number.isInteger(dayValue) && dayValue >= 1 && dayValue <= 31;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !(amountValue > 0) || !validDay) return;
    setSaving(true);
    setError('');
    try {
      const data: RecurringInput = {
        title: title.trim(), amount: amountValue, category, billingDay: dayValue,
        reminderDaysBefore: reminder, active: expense?.active ?? true,
      };
      if (accountId) data.accountId = accountId;
      if (expense?.lastPaidMonth) data.lastPaidMonth = expense.lastPaidMonth;
      await onSave(data);
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'No se pudo guardar el gasto fijo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
      onClick={onClose} role="presentation">
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 pb-8 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-3xl sm:pb-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {expense ? 'Editar gasto fijo' : 'Nuevo gasto fijo'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800">
            ×
          </button>
        </div>

        <label className="mt-4 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Nombre</span>
          <input autoFocus maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Internet, Luz, Spotify" className={field} />
        </label>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Monto mensual</span>
            <input type="number" min="0" step="0.01" inputMode="decimal" value={amount}
              onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={field} />
          </label>
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Día de cobro</span>
            <input type="number" min="1" max="31" step="1" inputMode="numeric" value={billingDay}
              onChange={(e) => setBillingDay(e.target.value)} placeholder="1–31" className={field} />
          </label>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Categoría</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
              {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Recordatorio</span>
            <select value={reminder} onChange={(e) => setReminder(Number(e.target.value))} className={field}>
              {REMINDERS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-3 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Cuenta sugerida</span>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
            {accounts.length === 0 && <option value="">Sin cuenta</option>}
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name} · {account.type === 'cash' ? 'Efectivo' : 'Banco'}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500 dark:text-red-400">{error}</p>}

        <button type="submit" disabled={saving || !title.trim() || !(amountValue > 0) || !validDay}
          className="mt-5 h-12 w-full rounded-2xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:opacity-40">
          {saving ? 'Guardando…' : expense ? 'Guardar cambios' : 'Crear gasto fijo'}
        </button>
      </form>
    </div>
  );
}
