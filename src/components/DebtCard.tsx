import { Pencil, Trash2 } from 'lucide-react';
import type { Debt } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface DebtCardProps {
  debt: Debt;
  onPay: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

const iconBtn = 'flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800';

const daysUntil = (dueDate: string): number => {
  const due = new Date(`${dueDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
};

export default function DebtCard({ debt, onPay, onEdit, onRemove }: DebtCardProps) {
  const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
  const percent = debt.totalAmount > 0
    ? Math.min(100, Math.round((debt.paidAmount / debt.totalAmount) * 100))
    : 0;
  const days = daysUntil(debt.dueDate);
  const overdue = days < 0;
  const badge = overdue ? 'Vencida' : days === 0 ? 'Vence hoy' : `Vence en ${days} día${days === 1 ? '' : 's'}`;
  const isInstallment = debt.frequency === 'weekly' || debt.frequency === 'monthly';
  const installments = debt.totalInstallments ?? 0;
  const installment = debt.installmentAmount ?? (installments > 0 ? debt.totalAmount / installments : 0);
  const paidInstallments = installment > 0 ? Math.floor(debt.paidAmount / installment) : 0;
  const currentInstallment = Math.min(Math.max(1, installments || 1), paidInstallments + 1);
  const unit = debt.frequency === 'weekly' ? 'sem' : 'mes';
  const showInstallments = isInstallment && installments > 0 && installment > 0;
  const installmentToPay = Math.min(installment, remaining);

  return (
    <article className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-sm transition-colors hover:border-rose-900/20 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
            <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{debt.title}</h3>
          </div>
          <div className="ml-3 mt-1 flex items-center gap-2">
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{debt.personOrEntity}</p>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              overdue
                ? 'bg-red-500/10 text-red-500 dark:text-red-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}>
              {badge}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button type="button" onClick={onEdit} aria-label={`Editar ${debt.title}`}
            className={`${iconBtn} hover:text-rose-900 dark:hover:text-rose-400`}>
            <Pencil size={15} />
          </button>
          <button type="button" onClick={onRemove} aria-label={`Eliminar ${debt.title}`}
            className={`${iconBtn} hover:text-red-500 dark:hover:text-red-400`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <p className="mt-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        {formatCurrency(remaining)}
        <span className="ml-1 text-xs font-normal text-zinc-500 dark:text-zinc-400">restante</span>
      </p>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-full rounded-full bg-rose-800 transition-all dark:bg-rose-500" style={{ width: `${percent}%` }} />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span>Pagado {percent}%</span>
        <span>{formatCurrency(debt.paidAmount)} de {formatCurrency(debt.totalAmount)}</span>
      </div>

      {showInstallments && (
        <div className="mt-2 rounded-xl bg-zinc-50 px-3 py-2 text-xs dark:bg-zinc-950">
          <p className="font-medium text-zinc-700 dark:text-zinc-300">
            Cuota {currentInstallment} de {installments} · {formatCurrency(installment)}/{unit}
          </p>
          <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">Próximo pago: {debt.dueDate}</p>
        </div>
      )}

      <button type="button" onClick={onPay}
        className="mt-3 h-10 w-full rounded-xl bg-rose-900 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] dark:bg-rose-800 dark:hover:bg-rose-700">
        {showInstallments ? `Pagar cuota (${formatCurrency(installmentToPay)})` : 'Registrar pago'}
      </button>
    </article>
  );
}
