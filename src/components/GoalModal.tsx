import { useState, type FormEvent } from 'react';
import type { SavingsGoal } from '../types/finance';
import type { NewSavingsGoal } from '../services/financeService';
import DateInput from './DateInput';
import { todayKey, validateAmount, validateDate, validateText } from '../utils/validators';

interface GoalModalProps {
  goal?: SavingsGoal;
  onClose: () => void;
  onSave: (data: NewSavingsGoal) => Promise<unknown> | void;
}

const field =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

export default function GoalModal({ goal, onClose, onSave }: GoalModalProps) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : '');
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const targetValue = Number(target.replace(',', '.'));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nameErr = validateText(name, 'El nombre de la meta', 2, 40);
    if (nameErr) { setError(nameErr); return; }
    const amountErr = validateAmount(targetValue);
    if (amountErr) { setError(amountErr); return; }
    if (deadline) {
      const dateErr = validateDate(deadline, { allowPast: false });
      if (dateErr) { setError(dateErr); return; }
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        targetAmount: targetValue,
        currentAmount: goal?.currentAmount ?? 0,
        deadline: deadline || '',
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'No se pudo guardar la meta.');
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
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{goal ? 'Editar meta' : 'Nueva meta'}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800">
            ×
          </button>
        </div>

        <label className="mt-4 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Nombre</span>
          <input autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Viaje" className={field} />
        </label>

        <label className="mt-3 block">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Monto objetivo</span>
          <input type="number" min="0" step="0.01" inputMode="decimal" value={target}
            onChange={(e) => setTarget(e.target.value)} placeholder="0.00" className={field} />
        </label>

        <div className="mt-3">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Fecha límite (opcional)</span>
          <div className="mt-1">
            <DateInput value={deadline} onChange={setDeadline} min={todayKey()} ariaLabel="Fecha límite" />
          </div>
        </div>

        {error && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500 dark:text-red-400">{error}</p>}

        <button type="submit" disabled={saving || !name.trim() || !(targetValue > 0)}
          className="mt-5 h-12 w-full rounded-2xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:opacity-40 dark:bg-rose-800 dark:hover:bg-rose-700">
          {saving ? 'Guardando…' : goal ? 'Guardar cambios' : 'Crear meta'}
        </button>
      </form>
    </div>
  );
}
