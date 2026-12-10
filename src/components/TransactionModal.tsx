import { useEffect, useRef, useState, type FormEvent } from 'react';
import AccountSelectorFields from './AccountSelectorFields';
import DateInput from './DateInput';
import SmartCaptureRunner from './SmartCaptureRunner';
import type { Account, Transaction, TransactionType } from '../types/finance';
import type { ExtractedTransaction } from '../services/aiReceiptService';
import { todayKey, validateAmount, validateDate, validateText, validateTransfer } from '../utils/validators';

const TYPES: { id: TransactionType; label: string; active: string }[] = [
  { id: 'expense', label: 'Gasto', active: 'bg-red-500 text-white' },
  { id: 'income', label: 'Ingreso', active: 'bg-emerald-500 text-white' },
  { id: 'transfer', label: 'Transferir', active: 'bg-blue-500 text-white' },
];

const CATEGORIES: Record<TransactionType, string[]> = {
  expense: ['Comida', 'Transporte', 'Hogar', 'Ocio', 'Salud', 'Otros'],
  income: ['Salario', 'Extra', 'Ventas', 'Regalo', 'Otros'],
  transfer: [],
};

const fieldClass =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

type NewTransaction = Omit<Transaction, 'id' | 'createdAt'>;

const pickTransferAccounts = (accounts: Account[]) => {
  const sorted = [...accounts].sort((a, b) => b.balance - a.balance);
  const from = sorted[0]?.id ?? '';
  return { from, to: sorted.find((account) => account.id !== from)?.id ?? '' };
};

interface TransactionModalProps {
  open: boolean;
  initialType?: TransactionType;
  captureMode?: 'voice' | 'receipt' | null;
  accounts: Account[];
  onClose: () => void;
  onSave: (data: NewTransaction) => Promise<unknown> | void;
}

export default function TransactionModal({ open, initialType = 'expense', captureMode = null, accounts, onClose, onSave }: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setType(initialType); setAmount(''); setCategory(''); setDate(todayKey()); setNote('');
    const defaults = pickTransferAccounts(accounts);
    setAccountId(initialType === 'transfer' ? defaults.from : accounts[0]?.id ?? '');
    setToAccountId(initialType === 'transfer' ? defaults.to : accounts[1]?.id ?? '');
    setSaving(false); setError('');
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open, initialType, accounts]);

  const applyExtraction = (data: ExtractedTransaction, matchedAccountId?: string) => {
    setType(data.type); setAmount(data.amount.toFixed(2)); setCategory(data.category); setNote(data.note);
    if (data.date) setDate(data.date); if (matchedAccountId) setAccountId(matchedAccountId); setError('');
  };

  if (!open) return null;
  const isTransfer = type === 'transfer';
  const availableTypes = accounts.length >= 2 ? TYPES : TYPES.filter((t) => t.id !== 'transfer');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const val = Number(amount.replace(',', '.'));
    const amountErr = validateAmount(val);
    if (amountErr) { setError(amountErr); return; }
    const dateErr = validateDate(date, { allowPast: true, minYear: 2020 });
    if (dateErr) { setError(dateErr); return; }
    if (note.trim()) {
      const noteErr = validateText(note, 'La nota', 1, 40);
      if (noteErr) { setError(noteErr); return; }
    }
    if (isTransfer) {
      const fromAcc = accounts.find((a) => a.id === accountId);
      const transferErr = validateTransfer(accountId, toAccountId, val, fromAcc?.balance ?? 0);
      if (transferErr) { setError(transferErr); return; }
    } else if (!category) {
      setError('Selecciona una categoría.'); return;
    }
    setSaving(true); setError('');
    try {
      await onSave({
        type, amount: val, category: isTransfer ? 'Transferencia' : category,
        date, note: note.trim(), accountId: accountId || undefined, toAccountId: isTransfer ? toAccountId : undefined,
      });
      onClose();
    } catch (err) {
      console.error(err); setError(err instanceof Error ? err.message : 'No se pudo guardar el movimiento');
    } finally {
      setSaving(false);
    }
  };

  const selCat = type === 'expense'
    ? 'border-red-500 bg-red-500/15 text-red-600 dark:text-red-400'
    : 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose} role="presentation">
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 pb-8 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-3xl sm:pb-5">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 sm:hidden" />
        <div className="flex items-center justify-between gap-2">
          <h2 className="shrink-0 text-base font-semibold text-zinc-900 dark:text-zinc-100 sm:text-lg">Nuevo movimiento</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="flex h-9 w-9 items-center justify-center rounded-full text-xl text-zinc-400 active:bg-zinc-100 dark:text-zinc-500 dark:active:bg-zinc-800">×</button>
        </div>
        <SmartCaptureRunner active={open} mode={captureMode} accounts={accounts} todayIso={todayKey()} onExtracted={applyExtraction} onError={setError} />

        <div className={`mt-4 grid gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800 ${availableTypes.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {availableTypes.map((opt) => (
            <button key={opt.id} type="button" onClick={() => { setType(opt.id); setCategory(''); if (opt.id === 'transfer') { const next = pickTransferAccounts(accounts); setAccountId(next.from); setToAccountId(next.to); } }}
              className={`h-11 rounded-lg text-sm transition-colors ${type === opt.id ? opt.active : 'text-zinc-500 dark:text-zinc-400'}`}>{opt.label}</button>
          ))}
        </div>

        <AccountSelectorFields accounts={accounts} from={accountId} to={toAccountId} transfer={isTransfer} onFrom={setAccountId} onTo={setToAccountId} />

        <label className="mt-4 flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
          <span className="text-3xl font-semibold text-zinc-400 dark:text-zinc-500">$</span>
          <input ref={inputRef} autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0.00" aria-label="Monto"
            className="w-full bg-transparent text-center text-4xl font-bold text-zinc-900 outline-none placeholder:text-zinc-300 dark:text-zinc-100 dark:placeholder:text-zinc-700" />
        </label>

        {!isTransfer && (
          <>
            <p className="mt-4 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Categoría</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {CATEGORIES[type].map((item) => (
                <button key={item} type="button" onClick={() => setCategory(item)}
                  className={`h-11 rounded-xl border text-sm font-medium transition-colors ${category === item ? selCat : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300'}`}>{item}</button>
              ))}
            </div>
          </>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Fecha</span>
            <div className="mt-1"><DateInput value={date} onChange={setDate} min="2020-01-01" max={todayKey()} required ariaLabel="Fecha" /></div>
          </div>
          <label className="block">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Nota</span>
            <input maxLength={40} value={note} placeholder="Opcional" onChange={(e) => setNote(e.target.value)} className={fieldClass} />
          </label>
        </div>

        {error && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-500 dark:text-red-400">{error}</p>}

        <button type="submit" disabled={saving || !amount || (!isTransfer && !category)}
          className="mt-5 h-14 w-full rounded-2xl bg-rose-900 text-base font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 active:scale-[0.99] disabled:opacity-40 dark:bg-rose-800 dark:hover:bg-rose-700">
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
    </div>
  );
}
