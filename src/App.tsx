import { lazy, Suspense, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AppShortcuts } from '@capawesome/capacitor-app-shortcuts';
import BottomNav, { type Tab } from './components/BottomNav';
import FloatingActionMenu from './components/FloatingActionMenu';
import HomeView from './components/HomeView';
import MonthSelector from './components/MonthSelector';
import TransactionModal from './components/TransactionModal';
import { LoginScreen, Spinner } from './components/AuthScreens';
import OnboardingGate from './components/OnboardingGate';
import { useAuth } from './hooks/useAuth';
import { useFinance } from './hooks/useFinance';

const AnalysisView = lazy(() => import('./components/AnalysisView'));
const SettingsView = lazy(() => import('./components/SettingsView'));
const GoalsDebtsView = lazy(() => import('./components/GoalsDebtsView'));

const TITLES: Record<Tab, string> = { inicio: 'Resumen', analisis: 'Movimientos', metas: 'Plan', ajustes: 'Configuración' };

interface ShellProps {
  uid: string; name: string; email: string; photoURL: string | null; onLogout: () => Promise<void>;
}

function Shell({ uid, name, email, photoURL, onLogout }: ShellProps) {
  const finance = useFinance(uid);
  const [activeTab, setActiveTab] = useState<Tab>('inicio');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'expense' | 'income'>('expense');
  const [captureMode, setCaptureMode] = useState<'voice' | 'receipt' | null>(null);
  const [error, setError] = useState('');
  const openTransaction = (capture: 'voice' | 'receipt' | null = null) => { setModalType('expense'); setCaptureMode(capture); setModalOpen(true); };

  useEffect(() => {
    const trigger = (type: string) => {
      if (type === 'expense' || type === 'income') { setModalType(type); setCaptureMode(null); setModalOpen(true); }
    };
    const w = window as unknown as { __FIIN_QUICK_ACTION__?: string };
    if (w.__FIIN_QUICK_ACTION__) { trigger(w.__FIIN_QUICK_ACTION__); w.__FIIN_QUICK_ACTION__ = undefined; }
    const onQuick = (e: Event) => trigger((e as CustomEvent<string>).detail);
    window.addEventListener('fiin_quick_action', onQuick);

    if (Capacitor.isNativePlatform()) {
      const handle = AppShortcuts.addListener('click', (event) => {
        if (event.shortcutId === 'add-expense') trigger('expense');
        else if (event.shortcutId === 'add-income') trigger('income');
      });
      return () => { window.removeEventListener('fiin_quick_action', onQuick); void handle.then((h) => h.remove()); };
    }
    return () => window.removeEventListener('fiin_quick_action', onQuick);
  }, []);

  const handleRemove = async (id: string) => {
    try { await finance.removeTransaction(id); } catch { setError('No se pudo eliminar el movimiento.'); }
  };

  if (finance.loading) return <Spinner />;

  const goalsSaved = finance.goals.reduce((sum, goal) => sum + goal.currentAmount, 0);
  const debtsPending = finance.debts.filter((debt) => debt.status === 'pending')
    .reduce((sum, debt) => sum + Math.max(0, debt.totalAmount - debt.paidAmount), 0);

  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-zinc-50/90 px-4 pb-3 pt-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto max-w-md">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Hola, {name.split(' ')[0]}</p>
          <h1 className="text-lg font-semibold">{TITLES[activeTab]}</h1>
          {(activeTab === 'inicio' || activeTab === 'analisis') && (
            <MonthSelector selectedDate={finance.selectedDate} isCurrentMonth={finance.isCurrentMonth}
              onPrev={finance.prevMonth} onNext={finance.nextMonth} />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 pb-32 pt-4">
        {error && <p className="mb-3 text-sm text-red-500 dark:text-red-400">{error}</p>}
        {activeTab === 'inicio' && (
          <HomeView weeklyStats={finance.weeklyStats} monthlyStats={finance.monthlyStats}
            monthlyIncome={finance.monthlyIncome} netBalance={finance.netBalance}
            isCurrentMonth={finance.isCurrentMonth}
            accounts={finance.accounts} totalWalletBalance={finance.totalWalletBalance}
            weeklyTransactions={finance.weeklyTransactions}
            monthlyTransactions={finance.monthlyTransactions}
            weeklyBudget={finance.currentWeeklyBudget}
            monthlyBudget={finance.currentMonthlyBudget}
            goalsSaved={goalsSaved} debtsPending={debtsPending} recurringExpenses={finance.recurringExpenses}
            onOpenPlan={() => setActiveTab('metas')}
            onEditLimits={() => setActiveTab('ajustes')} />
        )}
        {activeTab === 'analisis' && (
          <Suspense fallback={null}>
            <AnalysisView transactions={finance.monthlyTransactions} annualTransactions={finance.annualTransactions}
              accounts={finance.accounts} year={finance.selectedDate.getFullYear()} onRemove={handleRemove} />
          </Suspense>
        )}
        {activeTab === 'metas' && (
          <Suspense fallback={null}>
            <GoalsDebtsView goals={finance.goals} debts={finance.debts} accounts={finance.accounts}
              addGoal={finance.addGoal} editGoal={finance.editGoal} removeGoal={finance.removeGoal} contributeToGoal={finance.contributeToGoal}
              addDebt={finance.addDebt} editDebt={finance.editDebt} removeDebt={finance.removeDebt} payDebt={finance.payDebt}
              recurringExpenses={finance.recurringExpenses} addRecurringExpense={finance.addRecurringExpense} updateRecurringExpense={finance.updateRecurringExpense} deleteRecurringExpense={finance.deleteRecurringExpense} payRecurringExpense={finance.payRecurringExpense} />
          </Suspense>
        )}
        {activeTab === 'ajustes' && (
          <Suspense fallback={null}>
            <SettingsView uid={uid} name={name} email={email} photoURL={photoURL}
              weeklyLimit={finance.weeklyStats.limit} monthlyLimit={finance.monthlyStats.limit}
              weeklyCategoryLimits={finance.currentWeeklyBudget?.categoryLimits}
              monthlyCategoryLimits={finance.currentMonthlyBudget?.categoryLimits}
              selectedDate={finance.selectedDate} transactions={finance.monthlyTransactions}
              accounts={finance.accounts} totalWalletBalance={finance.totalWalletBalance}
              saveBudget={finance.saveBudget} onLogout={onLogout}
              onAddAccount={finance.addAccount} onDeleteAccount={finance.removeAccount} />
          </Suspense>
        )}
      </main>

      {(activeTab === 'inicio' || activeTab === 'analisis') && (
        <FloatingActionMenu onManual={() => openTransaction()} onVoice={() => openTransaction('voice')} onReceipt={() => openTransaction('receipt')} />
      )}

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
      <TransactionModal open={modalOpen} initialType={modalType} captureMode={captureMode} accounts={finance.accounts} onClose={() => { setModalOpen(false); setCaptureMode(null); }} onSave={finance.createTransaction} />
    </div>
  );
}

export default function App() {
  const { user, loading, loginWithGoogle, logout } = useAuth();

  useEffect(() => {
    const theme = (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, []);

  if (loading) return <Spinner />;
  if (!user) return <LoginScreen onLogin={loginWithGoogle} />;

  return (
    <OnboardingGate user={user}>
      <Shell uid={user.uid} name={user.displayName ?? user.email ?? 'Usuario'} email={user.email ?? ''}
        photoURL={user.photoURL} onLogout={logout} />
    </OnboardingGate>
  );
}
