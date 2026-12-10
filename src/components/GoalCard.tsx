import { Pencil, Trash2 } from 'lucide-react';
import type { SavingsGoal } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface GoalCardProps {
  goal: SavingsGoal;
  onPay: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800';

export default function GoalCard({ goal, onPay, onEdit, onRemove }: GoalCardProps) {
  const percent = goal.targetAmount > 0
    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
    : 0;

  return (
    <article className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-sm transition-colors hover:border-rose-900/20 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
            <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{goal.name}</h3>
          </div>
          {goal.deadline && (
            <p className="ml-3 mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Límite: {goal.deadline}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={onEdit} aria-label={`Editar ${goal.name}`}
            className={`${iconBtn} hover:text-rose-900 dark:hover:text-rose-400`}>
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onRemove} aria-label={`Eliminar ${goal.name}`}
            className={`${iconBtn} hover:text-red-500 dark:hover:text-red-400`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-full rounded-full bg-rose-800 transition-all dark:bg-rose-500" style={{ width: `${percent}%` }} />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span>{formatCurrency(goal.currentAmount)} / {formatCurrency(goal.targetAmount)}</span>
        <span className="font-semibold text-rose-900 dark:text-rose-400">{percent}%</span>
      </div>

      <button type="button" onClick={onPay}
        className="mt-3 h-9 w-full rounded-xl border border-rose-900/30 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-900/5 active:scale-[0.99] dark:border-rose-400/30 dark:text-rose-300 dark:hover:bg-rose-950/40">
        + Abonar
      </button>
    </article>
  );
}
