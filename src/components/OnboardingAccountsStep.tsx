import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import { createAccount, listAccounts, subscribeAccounts, type NewAccount } from '../services/accountService';
import type { Account } from '../types/finance';

export type AccountsStepHandle = { save: () => Promise<void> };

const QUICK = [
  { name: 'Billetera', label: 'Billetera', hint: 'Efectivo', type: 'cash' as const },
  { name: 'PRODUBANCO', label: 'PRODUBANCO', hint: 'Banco', type: 'bank' as const },
];

const OnboardingAccountsStep = forwardRef<AccountsStepHandle, { uid: string }>(
  function OnboardingAccountsStep({ uid }, ref) {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [selected, setSelected] = useState<Record<string, boolean>>({ Billetera: true, PRODUBANCO: true });
    const [otherName, setOtherName] = useState('');
    const [otherBalance, setOtherBalance] = useState('0');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => subscribeAccounts(uid, setAccounts), [uid]);

    const exists = (name: string) =>
      accounts.some((account) => account.name.trim().toLowerCase() === name.trim().toLowerCase());

    useImperativeHandle(ref, () => ({
      save: async () => {
        setError('');
        setSaving(true);
        try {
          const existing = await listAccounts(uid);
          const existingNames = new Set(existing.map((account) => account.name.trim().toLowerCase()));
          const pending: NewAccount[] = [];
          QUICK.forEach((account) => {
            const key = account.name.toLowerCase();
            if (selected[account.name] && !existingNames.has(key)) {
              pending.push({ name: account.name, type: account.type, balance: 0 });
            }
          });
          const extra = otherName.trim();
          const quickNames = QUICK.map((account) => account.name.toLowerCase());
          if (extra && !existingNames.has(extra.toLowerCase()) && !quickNames.includes(extra.toLowerCase())) {
            pending.push({ name: extra, type: 'bank', balance: Math.max(0, Number(otherBalance) || 0) });
          }
          if (pending.length) await Promise.all(pending.map((account) => createAccount(uid, account)));
        } catch {
          setError('No se pudieron guardar las cuentas. Intenta de nuevo.');
          throw new Error('No se pudieron guardar las cuentas.');
        } finally {
          setSaving(false);
        }
      },
    }), [otherBalance, otherName, selected, uid]);

    return (
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {QUICK.map((account) => {
            const already = exists(account.name);
            const active = selected[account.name] && !already;
            return (
              <button key={account.name} type="button" disabled={already} aria-pressed={active}
                onClick={() => setSelected((prev) => ({ ...prev, [account.name]: !prev[account.name] }))}
                className={`rounded-2xl border px-3 py-2 text-left transition-colors ${
                  already
                    ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-500'
                    : active
                      ? 'border-rose-900 bg-rose-900 text-white hover:bg-rose-800'
                      : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                }`}>
                <span className="block text-xs font-semibold">{account.label}</span>
                <span className={`mt-0.5 block text-[10px] ${active ? 'text-rose-100' : ''}`}>
                  {already ? 'Ya existe' : account.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Otro banco o cuenta</p>
          <div className="mt-2 grid grid-cols-[1fr_96px] gap-2">
            <input value={otherName} onChange={(event) => setOtherName(event.target.value)} maxLength={32}
              placeholder="Nombre" aria-label="Nombre de la cuenta"
              className="h-9 min-w-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-rose-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100" />
            <input type="number" min="0" step="0.01" inputMode="decimal" value={otherBalance}
              onChange={(event) => setOtherBalance(event.target.value)} aria-label="Saldo inicial"
              className="h-9 rounded-xl border border-zinc-200 bg-white px-2 text-xs text-zinc-900 outline-none focus:border-rose-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100" />
          </div>
          <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">Saldo inicial en USD (mínimo 0).</p>
        </div>

        {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}
        {saving && <p className="text-[10px] text-zinc-500 dark:text-zinc-400">Guardando cuentas…</p>}
      </div>
    );
  },
);

export default OnboardingAccountsStep;
