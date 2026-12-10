import { Pencil, Trash2 } from 'lucide-react';
import type { Account, RecurringExpense } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface RecurringExpenseCardProps {
  expense: RecurringExpense;
  account?: Account;
  paidThisMonth: boolean;
  onPay: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800';

export default function RecurringExpenseCard({
  expense, account, paidThisMonth, onPay, onEdit, onRemove,
}: RecurringExpenseCardProps) {
  return (
    <article className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-sm transition-colors hover:border-rose-900/20 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
            <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{expense.title}</h3>
          </div>
          <div className="ml-3 mt-1 flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              paidThisMonth
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}>
              {paidThisMonth ? 'Pagado este mes' : 'Pendiente'}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Día {expense.billingDay} de cada mes
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={onEdit} aria-label={`Editar ${expense.title}`}
            className={`${iconBtn} hover:text-rose-900 dark:hover:text-rose-400`}>
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onRemove} aria-label={`Eliminar ${expense.title}`}
            className={`${iconBtn} hover:text-red-500 dark:hover:text-red-400`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {formatCurrency(expense.amount)}
          </p>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
            {account?.name ?? 'Sin cuenta'} · {expense.category}
          </p>
        </div>
      </div>

      <button type="button" onClick={onPay} disabled={paidThisMonth}
        className="mt-3 h-10 w-full rounded-xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:bg-zinc-200 disabled:text-zinc-500 dark:bg-rose-800 dark:hover:bg-rose-700 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500">
        {paidThisMonth ? 'Pagado este mes' : `Registrar pago (${formatCurrency(expense.amount)})`}
      </button>
    </article>
  );
}
