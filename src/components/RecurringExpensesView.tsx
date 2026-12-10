import { useState } from 'react';
import type { Account, RecurringExpense } from '../types/finance';
import RecurringExpenseCard from './RecurringExpenseCard';
import RecurringExpenseModal from './RecurringExpenseModal';
import RecurringPaymentModal from './RecurringPaymentModal';
import { formatCurrency } from '../utils/dateUtils';

type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt'>;

interface RecurringExpensesViewProps {
  expenses: RecurringExpense[];
  accounts: Account[];
  addRecurringExpense: (data: RecurringInput) => Promise<unknown> | void;
  updateRecurringExpense: (id: string, data: Partial<RecurringInput>) => Promise<unknown> | void;
  deleteRecurringExpense: (id: string) => Promise<unknown> | void;
  payRecurringExpense: (expense: RecurringExpense, amount: number, accountId: string, date: string) => Promise<unknown> | void;
}

const monthKey = (): string => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const dateKey = (): string => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export default function RecurringExpensesView({
  expenses, accounts, addRecurringExpense, updateRecurringExpense,
  deleteRecurringExpense, payRecurringExpense,
}: RecurringExpensesViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState<RecurringExpense | null>(null);
  const [expenseToPay, setExpenseToPay] = useState<RecurringExpense | null>(null);
  const currentMonth = monthKey();
  const activeExpenses = expenses.filter((expense) => expense.active);
  const total = activeExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const pending = activeExpenses.filter((expense) => expense.lastPaidMonth !== currentMonth);
  const pendingAmount = pending.reduce((sum, expense) => sum + expense.amount, 0);
  const sortedExpenses = [...expenses].sort((a, b) => a.billingDay - b.billingDay);

  const requestRemove = (expense: RecurringExpense) => {
    if (!window.confirm(`¿Eliminar "${expense.title}"?`)) return;
    void Promise.resolve(deleteRecurringExpense(expense.id)).catch(console.error);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Total fijo mensual
            </p>
            <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(total)}</p>
          </div>
          <div className="border-l border-zinc-200 pl-3 dark:border-zinc-800">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Falta este mes
            </p>
            <p className="mt-1 text-lg font-semibold text-amber-600 dark:text-amber-400">
              {formatCurrency(pendingAmount)}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {pending.length} pago{pending.length === 1 ? '' : 's'} pendiente{pending.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {expenses.length} gasto{expenses.length === 1 ? '' : 's'} fijo{expenses.length === 1 ? '' : 's'}
        </p>
        <button type="button" onClick={() => setFormOpen(true)}
          className="h-10 rounded-xl bg-rose-900 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-95 dark:bg-rose-800 dark:hover:bg-rose-700">
          + Nuevo gasto fijo
        </button>
      </div>

      {sortedExpenses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Aún no tienes gastos fijos.
        </p>
      ) : (
        <div className="space-y-3">
          {sortedExpenses.map((expense) => (
            <RecurringExpenseCard key={expense.id} expense={expense}
              account={accounts.find((account) => account.id === expense.accountId)}
              paidThisMonth={expense.lastPaidMonth === currentMonth}
              onPay={() => setExpenseToPay(expense)}
              onEdit={() => setExpenseToEdit(expense)}
              onRemove={() => requestRemove(expense)} />
          ))}
        </div>
      )}

      {formOpen && (
        <RecurringExpenseModal accounts={accounts} onClose={() => setFormOpen(false)}
          onSave={addRecurringExpense} />
      )}
      {expenseToEdit && (
        <RecurringExpenseModal expense={expenseToEdit} accounts={accounts}
          onClose={() => setExpenseToEdit(null)}
          onSave={(data) => updateRecurringExpense(expenseToEdit.id, data)} />
      )}
      {expenseToPay && (
        <RecurringPaymentModal expense={expenseToPay} accounts={accounts}
          onClose={() => setExpenseToPay(null)}
          onSubmit={(amount, accountId) => payRecurringExpense(expenseToPay, amount, accountId, dateKey())} />
      )}
    </div>
  );
}
