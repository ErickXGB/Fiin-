import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createAccount, listAccounts, subscribeAccounts, updateAccount } from '../services/accountService';
import type { Account } from '../types/finance';

export type AccountsStepHandle = { save: () => Promise<void> };
type BankKind = 'bank' | 'savings' | 'card';
const BANK_KINDS: { value: BankKind; label: string }[] = [
  { value: 'bank', label: 'Banco' },
  { value: 'savings', label: 'Ahorros' },
  { value: 'card', label: 'Tarjeta' },
];
const input = 'mt-1 h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-rose-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100';
const card = 'rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800';
const label = 'text-[11px] font-medium text-zinc-500 dark:text-zinc-400';

const OnboardingAccountsStep = forwardRef<AccountsStepHandle, { uid: string }>(
  function OnboardingAccountsStep({ uid }, ref) {
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [walletBalance, setWalletBalance] = useState('0.00');
    const [bankName, setBankName] = useState('');
    const [bankKind, setBankKind] = useState<BankKind>('bank');
    const [bankBalance, setBankBalance] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const walletTouched = useRef(false);

    useEffect(() => subscribeAccounts(uid, setAccounts), [uid]);
    useEffect(() => {
      if (walletTouched.current) return;
      const wallet = accounts.find((account) => account.type === 'cash');
      if (wallet) setWalletBalance(wallet.balance.toFixed(2));
    }, [accounts]);

    const exists = (name: string) =>
      accounts.some((account) => account.name.trim().toLowerCase() === name.trim().toLowerCase());
    const duplicate = Boolean(bankName.trim())
      && (bankName.trim().toLowerCase() === 'billetera' || exists(bankName));

    useImperativeHandle(ref, () => ({
      save: async () => {
        setError(''); setSaving(true);
        try {
          const existing = await listAccounts(uid);
          const wallet = existing.find((account) => account.type === 'cash')
            ?? existing.find((account) => /efectivo|billetera/i.test(account.name));
          const walletAmount = Math.max(0, Number(walletBalance.replace(',', '.')) || 0);
          if (wallet) {
            await updateAccount(uid, wallet.id, /^efectivo$/i.test(wallet.name)
              ? { name: 'Billetera', balance: walletAmount }
              : { balance: walletAmount });
          } else {
            await createAccount(uid, { name: 'Billetera', type: 'cash', balance: walletAmount });
          }
          const extra = bankName.trim();
          if (extra && extra.toLowerCase() !== 'billetera'
            && !existing.some((account) => account.name.trim().toLowerCase() === extra.toLowerCase())) {
            const balance = Math.max(0, Number(bankBalance.replace(',', '.')) || 0);
            await createAccount(uid, { name: extra, type: 'bank', kind: bankKind, balance });
          }
        } catch {
          setError('No se pudieron guardar las cuentas. Intenta de nuevo.');
          throw new Error('No se pudieron guardar las cuentas.');
        } finally {
          setSaving(false);
        }
      },
    }), [bankBalance, bankKind, bankName, uid, walletBalance]);

    return (
      <div className="mt-4 space-y-3">
        <div className={card}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Billetera</p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Efectivo · incluida</p>
            </div>
            <span className="rounded-full bg-rose-900/10 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:text-rose-300">Incluida</span>
          </div>
          <label className="mt-2 block"><span className={label}>Saldo inicial (USD)</span>
            <input type="number" min="0" step="0.01" inputMode="decimal" value={walletBalance}
              onChange={(event) => { walletTouched.current = true; setWalletBalance(event.target.value); }}
              className={input} aria-label="Saldo inicial de la billetera" />
          </label>
        </div>

        <div className={card}>
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Añadir tu banco</p>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">Opcional. Puedes añadir más cuentas después.</p>
          <label className="mt-2 block"><span className={label}>Nombre del banco o cuenta</span>
            <input value={bankName} onChange={(event) => setBankName(event.target.value)} maxLength={40}
              placeholder="Ej. Mi banco, Cuenta de ahorros..." className={input} aria-label="Nombre del banco o cuenta" />
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="block"><span className={label}>Tipo</span>
              <select value={bankKind} onChange={(event) => setBankKind(event.target.value as BankKind)} className={input} aria-label="Tipo de cuenta">
                {BANK_KINDS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="block"><span className={label}>Saldo inicial (opcional)</span>
              <input type="number" min="0" step="0.01" inputMode="decimal" value={bankBalance}
                onChange={(event) => setBankBalance(event.target.value)} placeholder="0.00"
                className={input} aria-label="Saldo inicial del banco" />
            </label>
          </div>
          {duplicate && <p className="mt-1 text-[10px] text-rose-700 dark:text-rose-400">Ya existe una cuenta con ese nombre.</p>}
        </div>

        {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}
        {saving && <p className="text-[10px] text-zinc-500 dark:text-zinc-400">Guardando cuentas…</p>}
      </div>
    );
  },
);

export default OnboardingAccountsStep;
