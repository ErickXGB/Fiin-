import type { Account } from '../types/finance';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const selectClass =
  'mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-rose-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-rose-700';

interface Props {
  accounts: Account[];
  from: string;
  to: string;
  transfer: boolean;
  onFrom: (id: string) => void;
  onTo: (id: string) => void;
}

export default function AccountSelectorFields({ accounts, from, to, transfer, onFrom, onTo }: Props) {
  const options = accounts.length
    ? accounts.map((account) => (
      <option key={account.id} value={account.id}>{account.name} · {usd.format(account.balance)}</option>
    ))
    : [<option key="empty" value="">Sin cuentas</option>];

  const changeFrom = (id: string) => {
    if (transfer && id === to) { onFrom(to); onTo(from); return; }
    onFrom(id);
  };

  const changeTo = (id: string) => {
    if (transfer && id === from) { onTo(from); onFrom(to); return; }
    onTo(id);
  };

  if (!transfer) {
    return (
      <label className="mt-4 block">
        <span className="text-xs text-zinc-500 dark:text-zinc-400">Cuenta</span>
        <select value={from} onChange={(event) => onFrom(event.target.value)} className={selectClass}>
          {options}
        </select>
      </label>
    );
  }

  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <label className="block">
        <span className="text-xs text-zinc-500 dark:text-zinc-400">Origen</span>
        <select value={from} onChange={(event) => changeFrom(event.target.value)} className={selectClass}>
          {options}
        </select>
      </label>
      <label className="block">
        <span className="text-xs text-zinc-500 dark:text-zinc-400">Destino</span>
        <select value={to} onChange={(event) => changeTo(event.target.value)} className={selectClass}>
          {options}
        </select>
      </label>
    </div>
  );
}
