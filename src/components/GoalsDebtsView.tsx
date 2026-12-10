import { useState } from 'react';
import type { Account, Debt, RecurringExpense, SavingsGoal } from '../types/finance';
import GoalCard from './GoalCard';
import DebtCard from './DebtCard';
import GoalModal from './GoalModal';
import DebtModal from './DebtModal';
import PaymentModal from './PaymentModal';
import RecurringExpensesView from './RecurringExpensesView';

type GoalInput = Omit<SavingsGoal, 'id' | 'createdAt'>;
type DebtInput = Omit<Debt, 'id' | 'createdAt'>;
type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt'>;

interface GoalsDebtsViewProps {
  goals: SavingsGoal[];
  debts: Debt[];
  accounts: Account[];
  addGoal: (data: GoalInput) => Promise<unknown> | void;
  editGoal: (id: string, data: Partial<GoalInput>) => Promise<unknown> | void;
  removeGoal: (id: string) => Promise<unknown> | void;
  contributeToGoal: (goalId: string, amount: number, accountId: string) => Promise<void> | void;
  addDebt: (data: DebtInput) => Promise<unknown> | void;
  editDebt: (id: string, data: Partial<DebtInput>) => Promise<unknown> | void;
  removeDebt: (id: string) => Promise<unknown> | void;
  payDebt: (debtId: string, amount: number, accountId: string, isCompleted: boolean) => Promise<void> | void;
  recurringExpenses: RecurringExpense[];
  addRecurringExpense: (data: RecurringInput) => Promise<unknown> | void;
  updateRecurringExpense: (id: string, data: Partial<RecurringInput>) => Promise<unknown> | void;
  deleteRecurringExpense: (id: string) => Promise<unknown> | void;
  payRecurringExpense: (expense: RecurringExpense, amount: number, accountId: string, date: string) => Promise<unknown> | void;
}

export default function GoalsDebtsView({
  goals, debts, accounts, addGoal, editGoal, removeGoal, contributeToGoal,
  addDebt, editDebt, removeDebt, payDebt, recurringExpenses,
  addRecurringExpense, updateRecurringExpense, deleteRecurringExpense, payRecurringExpense,
}: GoalsDebtsViewProps) {
  const [section, setSection] = useState<'goals' | 'debts' | 'fixed'>('goals');
  const [goalOpen, setGoalOpen] = useState(false);
  const [debtOpen, setDebtOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<SavingsGoal | null>(null);
  const [debtToEdit, setDebtToEdit] = useState<Debt | null>(null);
  const [goalToPay, setGoalToPay] = useState<SavingsGoal | null>(null);
  const [debtToPay, setDebtToPay] = useState<Debt | null>(null);
  const pendingDebts = debts.filter((debt) => debt.status === 'pending');
  const installmentOf = (debt: Debt) => debt.installmentAmount
    ?? (debt.totalInstallments ? debt.totalAmount / debt.totalInstallments : 0);

  const requestRemoveGoal = (goal: SavingsGoal) => {
    if (!window.confirm(`¿Eliminar la meta "${goal.name}"?`)) return;
    void Promise.resolve(removeGoal(goal.id)).catch(console.error);
  };

  const requestRemoveDebt = (debt: Debt) => {
    if (!window.confirm(`¿Eliminar la deuda "${debt.title}"?`)) return;
    void Promise.resolve(removeDebt(debt.id)).catch(console.error);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
        {([
          { id: 'goals', label: 'Metas' },
          { id: 'debts', label: 'Deudas' },
          { id: 'fixed', label: 'Fijos' },
        ] as const).map((item) => (
          <button key={item.id} type="button" onClick={() => setSection(item.id)}
            className={`h-10 rounded-lg text-sm transition-colors ${
              section === item.id
                ? 'bg-white font-semibold text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}>
            {item.label}
          </button>
        ))}
      </div>

      {section !== 'fixed' && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {section === 'goals'
              ? `${goals.length} meta${goals.length === 1 ? '' : 's'}`
              : `${pendingDebts.length} pendiente${pendingDebts.length === 1 ? '' : 's'}`}
          </p>
          <button type="button"
            onClick={() => (section === 'goals' ? setGoalOpen(true) : setDebtOpen(true))}
            className="h-10 rounded-xl bg-rose-900 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-95 dark:bg-rose-800 dark:hover:bg-rose-700">
            + {section === 'goals' ? 'Nueva meta' : 'Nueva deuda'}
          </button>
        </div>
      )}

      {section === 'fixed' ? (
        <RecurringExpensesView expenses={recurringExpenses} accounts={accounts}
          addRecurringExpense={addRecurringExpense} updateRecurringExpense={updateRecurringExpense}
          deleteRecurringExpense={deleteRecurringExpense} payRecurringExpense={payRecurringExpense} />
      ) : section === 'goals' ? (
        goals.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
            Aún no tienes metas de ahorro.
          </p>
        ) : (
          <div className="space-y-3">
            {goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} onPay={() => setGoalToPay(goal)}
                onEdit={() => setGoalToEdit(goal)} onRemove={() => requestRemoveGoal(goal)} />
            ))}
          </div>
        )
      ) : pendingDebts.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          No tienes deudas pendientes.
        </p>
      ) : (
        <div className="space-y-3">
          {pendingDebts.map((debt) => (
            <DebtCard key={debt.id} debt={debt} onPay={() => setDebtToPay(debt)}
              onEdit={() => setDebtToEdit(debt)} onRemove={() => requestRemoveDebt(debt)} />
          ))}
        </div>
      )}

      {goalOpen && <GoalModal onClose={() => setGoalOpen(false)} onSave={addGoal} />}
      {debtOpen && <DebtModal onClose={() => setDebtOpen(false)} onSave={addDebt} />}
      {goalToEdit && (
        <GoalModal goal={goalToEdit} onClose={() => setGoalToEdit(null)}
          onSave={(data) => editGoal(goalToEdit.id, data)} />
      )}
      {debtToEdit && (
        <DebtModal debt={debtToEdit} onClose={() => setDebtToEdit(null)}
          onSave={(data) => editDebt(debtToEdit.id, data)} />
      )}
      {goalToPay && (
        <PaymentModal kind="goal" title={`Abonar a ${goalToPay.name}`} accounts={accounts}
          onClose={() => setGoalToPay(null)}
          onSubmit={(amount, accountId) => contributeToGoal(goalToPay.id, amount, accountId)} />
      )}
      {debtToPay && (
        <PaymentModal kind="debt" title={`Pagar ${debtToPay.title}`} accounts={accounts}
          remaining={Math.max(0, debtToPay.totalAmount - debtToPay.paidAmount)}
          initialAmount={debtToPay.frequency === 'weekly' || debtToPay.frequency === 'monthly'
            ? Math.min(installmentOf(debtToPay), Math.max(0, debtToPay.totalAmount - debtToPay.paidAmount))
            : undefined}
          onClose={() => setDebtToPay(null)}
          onSubmit={(amount, accountId, full) => payDebt(debtToPay.id, amount, accountId, full)} />
      )}
    </div>
  );
}
