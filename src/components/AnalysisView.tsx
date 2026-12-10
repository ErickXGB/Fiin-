import { useMemo, useState } from 'react';
import CategoryChart from './CategoryChart';
import TransactionList from './TransactionList';
import type { Account, Transaction } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

const formatMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

interface AnalysisViewProps {
  transactions: Transaction[];
  annualTransactions?: Transaction[];
  accounts?: Account[];
  year?: number;
  onRemove: (id: string) => Promise<void>;
}

const cardCls = 'rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-sm transition-colors hover:border-rose-900/20 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-800/30';

export default function AnalysisView({
  transactions, annualTransactions = [], accounts = [], year = new Date().getFullYear(), onRemove,
}: AnalysisViewProps) {
  const [annualOpen, setAnnualOpen] = useState(false);
  const [annualType, setAnnualType] = useState<'expense' | 'income'>('expense');

  const annTxs = annualTransactions.length > 0 ? annualTransactions : transactions;
  const annIncome = annTxs.reduce((sum, tx) => (tx.type === 'income' ? sum + tx.amount : sum), 0);
  const annExpense = annTxs.reduce((sum, tx) => (tx.type === 'expense' ? sum + tx.amount : sum), 0);
  const annBalance = annIncome - annExpense;

  const monthlyBreakdown = useMemo(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const tx of annTxs) {
      const k = tx.date.slice(0, 7), cur = map.get(k) ?? { inc: 0, exp: 0 };
      if (tx.type === 'income') cur.inc += tx.amount; else cur.exp += tx.amount;
      map.set(k, cur);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([k, v]) => ({ key: k, label: formatMonth(k), income: v.inc, expense: v.exp, balance: v.inc - v.exp }));
  }, [annTxs]);

  return (
    <div className="space-y-4">
      <section className={cardCls}>
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
          <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Gastos del mes por categoría</h2>
        </div>
        <CategoryChart transactions={transactions} type="expense" />
      </section>

      <section className={cardCls}>
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
          <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Movimientos</h2>
        </div>
        <TransactionList transactions={transactions} accounts={accounts} onRemove={onRemove} />
      </section>

      <section className={cardCls}>
        <button type="button" onClick={() => setAnnualOpen((o) => !o)}
          className="flex w-full items-center justify-between text-left">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 shrink-0 rounded-full bg-rose-900 dark:bg-rose-500" />
              <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Balance Anual ({year})</h2>
            </div>
            <div className="ml-3 mt-1 flex items-center gap-3 text-xs">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">+{formatCurrency(annIncome)}</span>
              <span className="font-semibold text-red-500 dark:text-red-400">-{formatCurrency(annExpense)}</span>
              <span className={`font-semibold ${annBalance >= 0 ? 'text-zinc-900 dark:text-zinc-100' : 'text-red-500 dark:text-red-400'}`}>
                Neto: {formatCurrency(annBalance)}
              </span>
            </div>
          </div>
          <span className="text-sm text-zinc-400">{annualOpen ? '▲' : '▼'}</span>
        </button>

        {annualOpen && (
          <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div className="flex rounded-xl bg-zinc-100 p-1 text-xs font-medium dark:bg-zinc-800">
              {(['expense', 'income'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setAnnualType(t)}
                  className={`flex-1 rounded-lg py-1.5 transition-colors ${
                    annualType === t ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white' : 'text-zinc-500 dark:text-zinc-400'
                  }`}>
                  {t === 'expense' ? 'Gastos' : 'Ingresos'}
                </button>
              ))}
            </div>

            <CategoryChart transactions={annTxs} type={annualType} />

            <div className="mt-5 space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Desglose mensual ({year})</h3>
              {monthlyBreakdown.length === 0 ? (
                <p className="py-2 text-center text-xs text-zinc-400">Sin datos este año.</p>
              ) : (
                monthlyBreakdown.map((m) => (
                  <div key={m.key} className="flex items-center justify-between rounded-xl bg-zinc-50 p-2.5 text-xs dark:bg-zinc-800/40">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">{m.label}</span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-emerald-600 dark:text-emerald-400">+{formatCurrency(m.income)}</span>
                      <span className="text-red-500 dark:text-red-400">-{formatCurrency(m.expense)}</span>
                      <span className={`font-semibold ${m.balance >= 0 ? 'text-zinc-900 dark:text-zinc-100' : 'text-red-500 dark:text-red-400'}`}>
                        {formatCurrency(m.balance)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
