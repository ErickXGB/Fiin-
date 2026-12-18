import { useState } from 'react';
import { Pencil } from 'lucide-react';
import type { Account } from '../types/finance';
import { updateAccount } from '../services/accountService';
import { formatCurrency } from '../utils/dateUtils';

type FormKind = 'cash' | 'bank' | 'savings' | 'card';
const KIND_OPTIONS: { value: FormKind; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'bank', label: 'Banco' },
  { value: 'savings', label: 'Ahorros' },
  { value: 'card', label: 'Tarjeta' },
];
const kindLabel = (acc: Account) =>
  acc.type === 'cash' ? 'Efectivo' : acc.kind === 'savings' ? 'Ahorros' : acc.kind === 'card' ? 'Tarjeta' : 'Banco';
const cardCls = 'rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const inputCls = 'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-rose-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';
const actionCls = 'h-9 flex-1 rounded-xl bg-rose-900 text-xs font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-60';
const iconCls = 'flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:text-rose-900 dark:text-zinc-500 dark:hover:text-rose-400';

interface Props {
  uid: string;
  accounts: Account[];
  totalWalletBalance: number;
  onAdd: (data: Omit<Account, 'id'>) => Promise<string>;
  onDelete: (id: string) => Promise<void>;
}

export default function AccountsSection({ uid, accounts, totalWalletBalance, onAdd, onDelete }: Props) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<FormKind>('cash');
  const [balance, setBalance] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editMsg, setEditMsg] = useState('');

  const handleAdd = async () => {
    const bal = Number(balance.replace(',', '.'));
    if (!name.trim() || !Number.isFinite(bal)) { setMsg('Nombre y saldo válido requeridos.'); return; }
    setSaving(true); setMsg('');
    try {
      await onAdd(kind === 'cash'
        ? { name: name.trim(), type: 'cash', balance: bal }
        : { name: name.trim(), type: 'bank', kind, balance: bal });
      setName(''); setBalance(''); setMsg('Cuenta añadida.');
    } catch { setMsg('No se pudo guardar.'); }
    finally { setSaving(false); }
  };

  const startEdit = (acc: Account) => {
    setEditingId(acc.id); setEditName(acc.name); setEditBalance(acc.balance.toFixed(2)); setEditMsg('');
  };

  const saveEdit = async (acc: Account) => {
    const bal = Number(editBalance.replace(',', '.'));
    if (!editName.trim() || !Number.isFinite(bal)) { setEditMsg('Nombre y saldo válido requeridos.'); return; }
    setEditSaving(true); setEditMsg('');
    try {
      await updateAccount(uid, acc.id, { name: editName.trim(), balance: bal });
      setEditingId(null);
    } catch { setEditMsg('No se pudo guardar.'); }
    finally { setEditSaving(false); }
  };

  return (
    <section className={cardCls}>
      <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Billeteras y Cuentas</h2>
      <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
        Total: <span className="font-semibold text-zinc-700 dark:text-zinc-300">{formatCurrency(totalWalletBalance)}</span>
      </p>

      <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
        {accounts.map((acc) => (
          <li key={acc.id} className="py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{acc.name}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{kindLabel(acc)} · {formatCurrency(acc.balance)}</p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => startEdit(acc)} aria-label={`Editar ${acc.name}`} className={iconCls}><Pencil size={15} /></button>
                <button type="button" onClick={() => void onDelete(acc.id)} aria-label={`Eliminar ${acc.name}`} className={`${iconCls} text-lg hover:text-red-500`}>×</button>
              </div>
            </div>
            {editingId === acc.id && (
              <div className="mt-2 rounded-xl border border-zinc-200 p-2 dark:border-zinc-800">
                <label className="block"><span className="text-[10px] text-zinc-500 dark:text-zinc-400">Nombre</span>
                  <input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={40} className={inputCls} />
                </label>
                <label className="mt-2 block"><span className="text-[10px] text-zinc-500 dark:text-zinc-400">Saldo actual</span>
                  <input type="number" step="0.01" inputMode="decimal" value={editBalance} onChange={(e) => setEditBalance(e.target.value)} className={inputCls} />
                </label>
                {editMsg && <p className="mt-1 text-[10px] text-red-500">{editMsg}</p>}
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => void saveEdit(acc)} disabled={editSaving} className={actionCls}>{editSaving ? 'Guardando…' : 'Guardar'}</button>
                  <button type="button" onClick={() => setEditingId(null)} disabled={editSaving} className={actionCls}>Cancelar</button>
                </div>
              </div>
            )}
          </li>
        ))}
        {accounts.length === 0 && (
          <li className="py-3 text-center text-xs text-zinc-400 dark:text-zinc-500">Sin cuentas</li>
        )}
      </ul>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Mi banco" className={inputCls} />
        </div>
        <div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Tipo</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as FormKind)} className={inputCls}>
            {KIND_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        <div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Saldo inicial</span>
          <input type="number" step="0.01" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0.00" className={inputCls} />
        </div>
      </div>

      <button type="button" onClick={() => void handleAdd()} disabled={saving}
        className="mt-3 h-11 w-full rounded-xl bg-rose-900 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-40">
        {saving ? 'Guardando…' : '+ Añadir cuenta'}
      </button>
      {msg && <p className="mt-2 text-center text-xs text-zinc-500 dark:text-zinc-400">{msg}</p>}
    </section>
  );
}
