import { useState, type FormEvent } from 'react';
import type { Debt, DebtFrequency } from '../types/finance';
import type { NewDebt } from '../services/financeService';
import { formatCurrency } from '../utils/dateUtils';
import DateInput from './DateInput';
import { todayKey, validateAmount, validateDate, validateText } from '../utils/validators';

interface DebtModalProps {
  debt?: Debt;
  onClose: () => void;
  onSave: (data: NewDebt) => Promise<unknown> | void;
}

const FREQUENCIES = [
  { value: 'once', label: 'Pago único' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensual' },
] as const;

const field =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

const REMINDERS = [{ value: 0, label: 'El mismo día' }, { value: 1, label: '1 día antes' }, { value: 3, label: '3 días antes' }];

export default function DebtModal({ debt, onClose, onSave }: DebtModalProps) {
  const [title, setTitle] = useState(debt?.title ?? '');
  const [creditor, setCreditor] = useState(debt?.personOrEntity ?? '');
  const [total, setTotal] = useState(debt ? String(debt.totalAmount) : '');
  const [dueDate, setDueDate] = useState(debt?.dueDate ?? '');
  const [reminder, setReminder] = useState(debt?.reminderDaysBefore ?? 0);
  const [frequency, setFrequency] = useState<DebtFrequency>(debt?.frequency ?? 'once');
  const [installments, setInstallments] = useState(debt?.totalInstallments ? String(debt.totalInstallments) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const totalValue = Number(total.replace(',', '.'));
  const installmentsValue = Number(installments);
  const isInstallment = frequency !== 'once';
  const installmentValue = isInstallment
    ? (totalValue > 0 && installmentsValue > 0 ? Math.round((totalValue / installmentsValue) * 100) / 100 : 0)
    : totalValue;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const titleErr = validateText(title, 'El título de la deuda', 2, 40);
    if (titleErr) { setError(titleErr); return; }
    const creditorErr = validateText(creditor, 'El acreedor o entidad', 2, 40);
    if (creditorErr) { setError(creditorErr); return; }
    const totalErr = validateAmount(totalValue);
    if (totalErr) { setError(totalErr); return; }
    const dateErr = validateDate(dueDate, { allowPast: false });
    if (dateErr) { setError(dateErr); return; }
    if (isInstallment && (!Number.isInteger(installmentsValue) || installmentsValue < 1)) {
      setError('El número de cuotas debe ser un número entero mayor a 0.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(), personOrEntity: creditor.trim(), totalAmount: totalValue,
        paidAmount: debt?.paidAmount ?? 0, dueDate, reminderDaysBefore: reminder, frequency,
        totalInstallments: isInstallment ? installmentsValue : 1, installmentAmount: installmentValue,
        status: (debt?.paidAmount ?? 0) >= totalValue ? 'paid' : 'pending',
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'No se pudo guardar la deuda.');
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
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{debt ? 'Editar deuda' : 'Nueva deuda'}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800">×</button>
        </div>

        <label className="mt-4 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Título</span>
          <input autoFocus maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Préstamo" className={field} />
        </label>

        <label className="mt-3 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Acreedor o entidad</span>
          <input maxLength={40} value={creditor} onChange={(e) => setCreditor(e.target.value)} placeholder="Ej. Banco" className={field} />
        </label>

        <div className="mt-3">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Frecuencia de pago</span>
          <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
            {FREQUENCIES.map((item) => (
              <button key={item.value} type="button" onClick={() => setFrequency(item.value)}
                className={`h-9 rounded-lg text-xs font-medium transition-colors ${frequency === item.value ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Monto total</span>
            <input type="number" min="0" step="0.01" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="0.00" className={field} />
          </label>
          <div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{isInstallment ? (debt ? 'Próximo pago' : 'Primera cuota') : 'Vencimiento'}</span>
            <div className="mt-1"><DateInput value={dueDate} onChange={setDueDate} min={todayKey()} ariaLabel="Vencimiento" /></div>
          </div>
        </div>

        {isInstallment && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Número de cuotas</span>
              <input type="number" min="1" step="1" inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value)} placeholder="Ej. 6" className={field} />
            </label>
            <div className="rounded-xl bg-emerald-500/10 px-3 py-2">
              <span className="text-xs text-emerald-700 dark:text-emerald-400">Valor por cuota</span>
              <p className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                {formatCurrency(installmentValue)}<span className="text-xs font-normal">/{frequency === 'weekly' ? 'sem' : 'mes'}</span>
              </p>
            </div>
          </div>
        )}

        <label className="mt-3 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Recordatorio</span>
          <select value={reminder} onChange={(e) => setReminder(Number(e.target.value))} className={field}>
            {REMINDERS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>

        {error && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500 dark:text-red-400">{error}</p>}

        <button type="submit" disabled={saving || !title.trim() || !creditor.trim() || !(totalValue > 0) || !dueDate}
          className="mt-5 h-12 w-full rounded-2xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:opacity-40 dark:bg-rose-800 dark:hover:bg-rose-700">
          {saving ? 'Guardando…' : debt ? 'Guardar cambios' : 'Crear deuda'}
        </button>
      </form>
    </div>
  );
}
