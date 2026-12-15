import { useEffect, useState } from 'react';
import type { Account, Transaction } from '../types/finance';
import { formatCurrency } from '../utils/dateUtils';
import { updateTransactionAndBalance } from '../services/transactionEditService';
import { applyFeeLearning } from '../services/learnedFeesService';
interface TransactionDetailOverlayProps {
  tx: Transaction;
  accounts: Account[];
  onClose: () => void;
  onDelete: (tx: Transaction) => void | Promise<void>;
}
const CATEGORIES = ['Comida', 'Transporte', 'Hogar', 'Salud', 'Ocio', 'Otros'];
const typeLabel: Record<Transaction['type'], string> = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia' };
const label = 'text-[10px] font-semibold uppercase tracking-wide text-zinc-500';
const field = 'mt-1 h-10 w-full rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-sm text-zinc-100 outline-none focus:border-rose-700';
const area = 'mt-1 w-full resize-none rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-rose-700';
const action = 'h-10 flex-1 rounded-xl bg-rose-900 text-xs font-semibold text-white transition-colors hover:bg-rose-800';
const toMs = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function' && Number.isFinite(obj.toMillis())) return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return null;
};

const formatDateTime = (value: unknown): string => {
  const ms = toMs(value);
  const date = ms == null ? null : new Date(ms);
  if (!date || Number.isNaN(date.getTime())) return 'Hora no registrada';
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(date);
};

export default function TransactionDetailOverlay({ tx, accounts, onClose, onDelete }: TransactionDetailOverlayProps) {
  const [visible, setVisible] = useState(false);
  const [display, setDisplay] = useState({ amount: tx.amount, category: tx.category || 'Otros', note: tx.note || '' });
  const [draft, setDraft] = useState({ amount: String(tx.amount), category: tx.category || 'Otros', note: tx.note || '' });
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const accMap = Object.fromEntries(accounts.map((account) => [account.id, account.name]));
  const isTransfer = tx.type === 'transfer';
  const from = tx.accountId ? accMap[tx.accountId] : '';
  const to = tx.toAccountId ? accMap[tx.toAccountId] : '';
  const amountColor = isTransfer ? 'text-blue-400' : tx.type === 'income' ? 'text-emerald-400' : 'text-red-400';
  const amount = `${isTransfer ? '' : tx.type === 'income' ? '+' : '-'}${formatCurrency(display.amount)}`;
  const categories = CATEGORIES.includes(display.category) ? CATEGORIES : [display.category, ...CATEGORIES];
  const currentTx = { ...tx, amount: display.amount, category: display.category, note: display.note };

  const startEdit = () => {
    setDraft({ amount: String(display.amount), category: display.category, note: display.note });
    setError('');
    setEditing(true);
  };

  const save = async () => {
    const nextAmount = Math.round(Number(draft.amount) * 100) / 100;
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) { setError('Ingresa un monto válido.'); return; }
    setSaving(true); setError('');
    try {
      await updateTransactionAndBalance(tx, { amount: nextAmount, category: draft.category, note: draft.note.trim() }, display.amount);
      await applyFeeLearning(tx, display.amount, nextAmount).catch(() => undefined);
      setDisplay({ amount: nextAmount, category: draft.category, note: draft.note.trim() });
      setEditing(false);
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div role="presentation" onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-5 backdrop-blur-md transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      <div className="w-full max-w-sm" onClick={(event) => event.stopPropagation()}>
        <div role="dialog" aria-modal="true" aria-label="Detalle del movimiento"
          className={`w-full max-w-sm rounded-2xl border border-rose-900/50 bg-zinc-900 p-5 text-zinc-100 shadow-2xl transition-all duration-[180ms] ${visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}>
          <div className="flex items-start justify-between gap-3">
            <p className={`text-3xl font-bold ${amountColor}`}>{amount}</p>
            <span className="rounded-full bg-rose-900/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-rose-200">{typeLabel[tx.type]}</span>
          </div>
          {editing ? (
            <div className="mt-4 space-y-3">
              <label className="block"><span className={label}>Monto</span>
                <input type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.amount}
                  onChange={(event) => setDraft((prev) => ({ ...prev, amount: event.target.value }))} className={field} />
              </label>
              <label className="block"><span className={label}>Categoría</span>
                <select value={draft.category} onChange={(event) => setDraft((prev) => ({ ...prev, category: event.target.value }))} className={field}>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label className="block"><span className={label}>Nota / Detalle</span>
                <textarea rows={2} maxLength={120} value={draft.note}
                  onChange={(event) => setDraft((prev) => ({ ...prev, note: event.target.value }))} className={area} />
              </label>
              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div><p className={label}>Detalle</p>
                <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-100">{display.note || 'Sin detalle'}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><p className={label}>Categoría</p>
                  <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">{display.category || 'Sin categoría'}</p>
                </div>
                <div><p className={label}>Cuenta</p>
                  <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">
                    {isTransfer ? `${from || 'Cuenta'} → ${to || 'Cuenta'}` : accMap[tx.accountId ?? ''] || 'Sin cuenta'}
                  </p>
                </div>
              </div>
              <div><p className={label}>Fecha y hora</p>
                <p className="mt-0.5 whitespace-normal break-words text-sm text-zinc-200">{formatDateTime(tx.createdAt)}</p>
              </div>
            </div>
          )}
        </div>
        <div className="mt-2 flex gap-2">
          {editing ? (
            <>
              <button type="button" onClick={() => void save()} disabled={saving} className={`${action} disabled:opacity-60`}>{saving ? 'Guardando…' : 'Guardar'}</button>
              <button type="button" onClick={() => setEditing(false)} disabled={saving} className={`${action} disabled:opacity-60`}>Cancelar</button>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose} className={action}>Cerrar</button>
              <button type="button" onClick={startEdit} className={action}>Editar</button>
              <button type="button" onClick={() => { void onDelete(currentTx); onClose(); }} className={action}>Eliminar</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
