import { useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Account, Transaction } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';
import { sortTransactions } from '../services/financeService';
import TransactionDetailOverlay from './TransactionDetailOverlay';

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gastos' },
  { id: 'income', label: 'Ingresos' },
  { id: 'transfer', label: 'Transferencias' },
] as const;

type Filter = (typeof FILTERS)[number]['id'];

interface TransactionListProps {
  transactions: Transaction[];
  accounts?: Account[];
  onRemove: (id: string, tx?: Transaction) => Promise<void>;
}

const weekLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return { key: 'sin-fecha', label: 'Sin fecha' };
  const week = Math.ceil(d / 7);
  const start = (week - 1) * 7 + 1;
  const end = Math.min(week * 7, new Date(y, m, 0).getDate());
  const month = new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
  return { key: `${y}-${m}-${week}`, label: `Semana ${week} (${start} - ${end} ${month})` };
};

export default function TransactionList({ transactions, accounts = [], onRemove }: TransactionListProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const accMap = Object.fromEntries(accounts.map((a) => [a.id, a.name]));
  const groups = useMemo(() => {
    const expenses = new Map<string, number>();
    transactions.forEach((tx) => {
      if (tx.type !== 'expense') return;
      const { key } = weekLabel(tx.date);
      expenses.set(key, (expenses.get(key) ?? 0) + tx.amount);
    });
    const map = new Map<string, { key: string; label: string; expense: number; txs: Transaction[] }>();
    transactions
      .filter((tx) => filter === 'all' || tx.type === filter)
      .sort(sortTransactions)
      .forEach((tx) => {
        const { key, label } = weekLabel(tx.date);
        const group = map.get(key) ?? { key, label, expense: expenses.get(key) ?? 0, txs: [] };
        group.txs.push(tx);
        map.set(key, group);
      });
    return Array.from(map.values());
  }, [transactions, filter]);

  return (
    <div className="mt-3">
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-1 text-xs font-medium dark:bg-zinc-800">
        {FILTERS.map((opt) => (
          <button key={opt.id} type="button" onClick={() => setFilter(opt.id)}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 ${filter === opt.id ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'}`}>
            {opt.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin movimientos para este filtro.</p>
      ) : (
        <div className="mt-3 space-y-3">
          {groups.map((group) => (
            <div key={group.key}>
              <div className="flex items-center justify-between border-b border-rose-900/10 pb-1 dark:border-rose-400/10">
                <span className="text-[11px] font-semibold tracking-wide text-rose-900 dark:text-rose-400">{group.label}</span>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Gastos {formatCurrency(group.expense)}</span>
              </div>
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {group.txs.map((tx) => {
                  const isTransfer = tx.type === 'transfer';
                  const from = tx.accountId ? accMap[tx.accountId] : '';
                  const to = tx.toAccountId ? accMap[tx.toAccountId] : '';
                  return (
                    <li key={tx.id} onClick={() => setSelectedTx(tx)} className="flex cursor-pointer items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-sm font-medium ${isTransfer ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                          {isTransfer ? (
                            <span className="inline-flex items-center gap-1.5">
                              <ArrowLeftRight size={14} className="shrink-0" />
                              {from || 'Cuenta'} → {to || 'Cuenta'}
                            </span>
                          ) : (
                            <>{tx.category}{tx.note ? ` · ${tx.note}` : ''}</>
                          )}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {tx.date}
                          {tx.note && isTransfer ? ` · ${tx.note}` : ''}
                          {!isTransfer && tx.accountId && accMap[tx.accountId] ? ` · ${accMap[tx.accountId]}` : ''}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold ${isTransfer ? 'text-blue-600 dark:text-blue-400' : tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500 dark:text-red-400'}`}>
                        {isTransfer ? '' : tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </span>
                      <button type="button" onClick={(event) => { event.stopPropagation(); void onRemove(tx.id, tx); }}
                        aria-label={`Eliminar ${tx.category}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-zinc-400 hover:text-red-500 active:bg-zinc-100 dark:text-zinc-500 dark:hover:text-red-400 dark:active:bg-zinc-800">
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      {selectedTx && (
        <TransactionDetailOverlay
          tx={selectedTx}
          accounts={accounts}
          onClose={() => setSelectedTx(null)}
          onDelete={(tx) => onRemove(tx.id, tx)}
        />
      )}
    </div>
  );
}
