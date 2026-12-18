import { useState, lazy, Suspense } from 'react';
import { Capacitor } from '@capacitor/core';
import { useSyncStatus } from '../hooks/useSyncStatus';
import type { NewBudget } from '../services/financeService';
import type { Account, Transaction } from '../types/finance';
import { buildCsv } from '../utils/csv';
import { getMonthRange } from '../utils/dateUtils';
import BudgetLimitsSection from './BudgetLimitsSection';
import BankDetectionCard from './BankDetectionCard';
import MerchantRulesCard from './MerchantRulesCard';
import NotificationSetupCard from './NotificationSetupCard';
import OnboardingGuide from './OnboardingGuide';
import { completeOnboarding } from '../services/onboardingService';

const AccountsSection = lazy(() => import('./AccountsSection'));

const toIso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const cardCls = 'rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const titleCls = 'text-sm font-medium text-zinc-500 dark:text-zinc-400';

interface SettingsViewProps {
  uid: string; name: string; email: string; photoURL: string | null;
  weeklyLimit: number; monthlyLimit: number; selectedDate: Date;
  weeklyCategoryLimits?: Record<string, number>;
  monthlyCategoryLimits?: Record<string, number>;
  transactions: Transaction[];
  accounts: Account[];
  totalWalletBalance: number;
  saveBudget: (data: NewBudget, id?: string) => Promise<string>;
  onLogout: () => Promise<void>;
  onAddAccount: (data: Omit<Account, 'id'>) => Promise<string>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export default function SettingsView(props: SettingsViewProps) {
  const { uid, name, email, photoURL, weeklyLimit, monthlyLimit, selectedDate, transactions,
    accounts, totalWalletBalance, weeklyCategoryLimits, monthlyCategoryLimits,
    saveBudget, onLogout, onAddAccount, onDeleteAccount } = props;
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('theme') as 'dark' | 'light') || 'dark');
  const { online, fromCache } = useSyncStatus(uid);
  const isAndroidNative = Capacitor.isNativePlatform();
  const [guideOpen, setGuideOpen] = useState(false);

  const applyTheme = (next: 'dark' | 'light') => {
    setTheme(next);
    localStorage.setItem('theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  const exportCsv = () => {
    const blob = new Blob([buildCsv(transactions)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `movimientos-${toIso(getMonthRange(selectedDate).start).slice(0, 7)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <section className={cardCls}>
        <h2 className={titleCls}>Perfil</h2>
        <div className="mt-3 flex items-center gap-3">
          {photoURL ? (
            <img src={photoURL} alt={name} className="h-12 w-12 rounded-full" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-900/15 text-base font-semibold text-rose-700 dark:text-rose-400">
              {name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{name}</p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{email}</p>
          </div>
        </div>
        <button type="button" onClick={() => setGuideOpen(true)} className="mt-3 h-10 w-full rounded-xl bg-rose-900 text-xs font-semibold text-white hover:bg-rose-800">Ver guía de uso</button>
        <button type="button" onClick={() => void onLogout()}
          className="mt-2 h-11 w-full rounded-xl bg-red-500/10 text-sm font-medium text-red-600 dark:text-red-400 active:bg-red-500/20">
          Cerrar sesión
        </button>
      </section>

      {isAndroidNative && (
        <>
          <NotificationSetupCard />
          <BankDetectionCard />
        </>
      )}

      <MerchantRulesCard />

      <section className={cardCls}>
        <h2 className={titleCls}>Apariencia</h2>
        <div className="mt-3 flex items-center justify-between gap-3 py-1">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Modo Oscuro</p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {theme === 'dark' ? 'Activado (tema oscuro)' : 'Desactivado (tema claro)'}
            </p>
          </div>
          <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Modo Oscuro"
            onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${theme === 'dark' ? 'bg-rose-900' : 'bg-zinc-300 dark:bg-zinc-700'}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold leading-none transition-transform ${theme === 'dark' ? 'translate-x-6 text-rose-900' : 'translate-x-1 text-zinc-500'}`}>
              {theme === 'dark' ? '✓' : '✕'}
            </span>
          </button>
        </div>
      </section>

      <BudgetLimitsSection
        weeklyLimit={weeklyLimit} monthlyLimit={monthlyLimit} selectedDate={selectedDate}
        weeklyCategoryLimits={weeklyCategoryLimits} monthlyCategoryLimits={monthlyCategoryLimits}
        saveBudget={saveBudget}
      />

      <section className={cardCls}>
        <h2 className={titleCls}>Exportar datos</h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Movimientos del mes en formato CSV.</p>
        <button type="button" onClick={exportCsv}
          className="mt-3 h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 text-sm font-medium text-zinc-800 active:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800 dark:text-zinc-200 dark:active:bg-zinc-700">
          Descargar CSV ({transactions.length})
        </button>
      </section>

      <section className={cardCls}>
        <h2 className={titleCls}>Estado de sincronización</h2>
        <div className="mt-3 flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${online && !fromCache ? 'bg-rose-900' : 'bg-amber-500'}`} />
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            {online && !fromCache ? 'En línea · sincronizado' : 'Caché local · sin conexión'}
          </p>
        </div>
      </section>

      <Suspense fallback={null}>
        <AccountsSection uid={uid} accounts={accounts} totalWalletBalance={totalWalletBalance}
          onAdd={onAddAccount} onDelete={onDeleteAccount} />
      </Suspense>

      {guideOpen && (
        <OnboardingGuide uid={uid} mode="full"
          onComplete={async () => { await completeOnboarding(uid); setGuideOpen(false); }} />
      )}
    </div>
  );
}
