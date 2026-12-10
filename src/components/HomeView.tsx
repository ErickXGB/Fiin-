import BalanceCard from './BalanceCard';
import BudgetCard from './BudgetCard';
import type { PeriodStats } from '../hooks/useFinance';
import type { Account, RecurringExpense, Transaction } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface HomeViewProps {
  weeklyStats: PeriodStats;
  monthlyStats: PeriodStats;
  monthlyIncome: number;
  netBalance: number;
  isCurrentMonth: boolean;
  accounts: Account[];
  totalWalletBalance: number;
  weeklyTransactions: Transaction[];
  monthlyTransactions: Transaction[];
  weeklyBudget?: { categoryLimits?: Record<string, number> };
  monthlyBudget?: { categoryLimits?: Record<string, number> };
  goalsSaved: number;
  debtsPending: number;
  recurringExpenses: RecurringExpense[];
  onOpenPlan: () => void;
  onEditLimits: () => void;
}

export default function HomeView({
  weeklyStats, monthlyStats, monthlyIncome, netBalance, isCurrentMonth,
  accounts, totalWalletBalance, weeklyTransactions, monthlyTransactions,
  weeklyBudget, monthlyBudget, goalsSaved, debtsPending, recurringExpenses, onOpenPlan, onEditLimits,
}: HomeViewProps) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const fixedPending = recurringExpenses.filter((expense) => expense.active && expense.lastPaidMonth !== currentMonth).length;
  const pendingFixedTotal = monthlyStats.pendingFixedTotal ?? 0;

  return (
    <div className="space-y-4">
      {accounts.length > 0 && (
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-sm transition-colors hover:border-rose-900/20 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30">
          <div className="flex items-baseline justify-between">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
              <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Billeteras</h2>
            </div>
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(totalWalletBalance)}</span>
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {accounts.map((acc) => (
              <div key={acc.id}
                className="flex shrink-0 flex-col rounded-xl bg-zinc-50 px-3 py-2 dark:bg-zinc-800">
                <span className="max-w-[88px] truncate text-xs text-zinc-500 dark:text-zinc-400">{acc.name}</span>
                <span className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{formatCurrency(acc.balance)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {isCurrentMonth && (
        <BudgetCard
          title="Presupuesto Semanal"
          stats={weeklyStats}
          transactions={weeklyTransactions}
          categoryLimits={weeklyBudget?.categoryLimits}
          onEditLimit={onEditLimits}
        />
      )}
      <BudgetCard
        title="Presupuesto Mensual"
        stats={monthlyStats}
        transactions={monthlyTransactions}
        categoryLimits={monthlyBudget?.categoryLimits}
        reservedAmount={pendingFixedTotal}
        onEditLimit={onEditLimits}
      />
      <BalanceCard income={monthlyIncome} expenses={monthlyStats.spent} balance={netBalance} />

      <button type="button" onClick={onOpenPlan}
        className="grid w-full grid-cols-2 gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4 text-left shadow-sm transition-colors hover:border-rose-900/20 active:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30 dark:active:bg-zinc-800">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Ahorrado en Metas</p>
          </div>
          <p className="ml-2.5 mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(goalsSaved)}</p>
        </div>
        <div className="border-l border-zinc-200 pl-3 dark:border-zinc-800">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Deudas Pendientes</p>
          <p className="mt-1 text-lg font-semibold text-amber-600 dark:text-amber-400">{formatCurrency(debtsPending)}</p>
        </div>
        {fixedPending > 0 && (
          <p className="col-span-2 mt-1 flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            {fixedPending} pago{fixedPending === 1 ? '' : 's'} fijo{fixedPending === 1 ? '' : 's'} pendiente{fixedPending === 1 ? '' : 's'} este mes
          </p>
        )}
      </button>
    </div>
  );
}
