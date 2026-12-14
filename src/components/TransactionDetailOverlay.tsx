import { useEffect, useState } from 'react';
import type { Account, Transaction } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';

interface TransactionDetailOverlayProps {
  tx: Transaction;
  accounts: Account[];
  onClose: () => void;
  onDelete: (tx: Transaction) => void | Promise<void>;
}

const typeLabel: Record<Transaction['type'], string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
};

const toMs = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      const ms = obj.toMillis();
      if (Number.isFinite(ms)) return ms;
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return null;
};

const formatDateTime = (value: unknown): string => {
  const ms = toMs(value);
  if (ms == null) return 'Hora no registrada';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return 'Hora no registrada';
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(date);
};

export default function TransactionDetailOverlay({
  tx, accounts, onClose, onDelete,
}: TransactionDetailOverlayProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const accMap = Object.fromEntries(accounts.map((account) => [account.id, account.name]));
  const isTransfer = tx.type === 'transfer';
  const from = tx.accountId ? accMap[tx.accountId] : '';
  const to = tx.toAccountId ? accMap[tx.toAccountId] : '';
  const amountColor = isTransfer ? 'text-blue-400' : tx.type === 'income' ? 'text-emerald-400' : 'text-red-400';
  const amount = `${isTransfer ? '' : tx.type === 'income' ? '+' : '-'}${formatCurrency(tx.amount)}`;

  return (
    <div role="presentation" onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-5 backdrop-blur-md transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      <div className="w-full max-w-sm" onClick={(event) => event.stopPropagation()}>
        <div role="dialog" aria-modal="true" aria-label="Detalle del movimiento"
          className={`w-full max-w-sm rounded-2xl border border-rose-900/50 bg-zinc-900 p-5 text-zinc-100 shadow-2xl transition-all duration-[180ms] ${visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}>
          <div className="flex items-start justify-between gap-3">
            <p className={`text-3xl font-bold ${amountColor}`}>{amount}</p>
            <span className="rounded-full bg-rose-900/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-rose-200">
              {typeLabel[tx.type]}
            </span>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Detalle</p>
              <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-100">{tx.note || 'Sin detalle'}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Categoría</p>
                <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">{tx.category || 'Sin categoría'}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Cuenta</p>
                <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">
                  {isTransfer ? `${from || 'Cuenta'} → ${to || 'Cuenta'}` : accMap[tx.accountId ?? ''] || 'Sin cuenta'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Fecha y hora</p>
              <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">{formatDateTime(tx.createdAt)}</p>
            </div>
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={onClose}
            className="h-10 flex-1 rounded-xl bg-rose-900 text-xs font-semibold text-white transition-colors hover:bg-rose-800">Cerrar</button>
          <button type="button" onClick={() => { void onDelete(tx); onClose(); }}
            className="h-10 flex-1 rounded-xl bg-red-500/15 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/25">Eliminar</button>
        </div>
      </div>
    </div>
  );
}
