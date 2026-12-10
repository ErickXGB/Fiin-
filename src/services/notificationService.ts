import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { Debt, RecurringExpense } from '../types/finance';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const toMonthKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const recurringDueDate = (year: number, monthIndex: number, billingDay: number): Date => {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return new Date(year, monthIndex, Math.min(billingDay, lastDay), 9, 0, 0);
};

const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const withTodayBackup = (at: Date, now: Date): Date => {
  if (!sameDay(at, now)) return at;
  const nine = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  return now.getTime() >= nine.getTime() ? new Date(Date.now() + 60 * 1000) : nine;
};

export async function requestNotificationPermissions(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const status = await LocalNotifications.checkPermissions();
  if (status.display !== 'granted') await LocalNotifications.requestPermissions();
}

export async function scheduleDebtReminders(debts: Debt[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const pending = await LocalNotifications.getPending();
  const previous = pending.notifications.filter(
    (n) => (n.extra as { kind?: string } | undefined)?.kind === 'debt',
  );
  if (previous.length > 0) {
    await LocalNotifications.cancel({ notifications: previous.map((n) => ({ id: n.id })) });
  }

  const now = new Date();
  const notifications: LocalNotificationSchema[] = [];

  debts.forEach((debt, index) => {
    if (debt.status !== 'pending') return;
    const due = new Date(`${debt.dueDate}T09:00:00`);
    if (Number.isNaN(due.getTime())) return;
    const dueAt = withTodayBackup(due, now);

    const addAlert = (id: number, at: Date) => {
      if (at.getTime() <= now.getTime()) return;
      notifications.push({
        id,
        title: debt.title,
        body: `${usd.format(Math.max(0, debt.totalAmount - debt.paidAmount))} pendiente · ${debt.personOrEntity}`,
        schedule: { at, allowWhileIdle: true },
        extra: { kind: 'debt', debtId: debt.id },
      });
    };

    const base = 1000 + index * 2;
    addAlert(base, dueAt);
    const reminder = new Date(due);
    reminder.setDate(reminder.getDate() - debt.reminderDaysBefore);
    addAlert(base + 1, reminder);
  });

  if (notifications.length > 0) await LocalNotifications.schedule({ notifications });
}

export async function scheduleRecurringReminders(expenses: RecurringExpense[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const pending = await LocalNotifications.getPending();
  const previous = pending.notifications.filter(
    (n) => (n.extra as { kind?: string } | undefined)?.kind === 'recurring',
  );
  if (previous.length > 0) {
    await LocalNotifications.cancel({ notifications: previous.map((n) => ({ id: n.id })) });
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentMonth = toMonthKey(now);
  const notifications: LocalNotificationSchema[] = [];

  expenses.forEach((expense, index) => {
    if (!expense.active || expense.billingDay < 1 || expense.billingDay > 31) return;

    let due = recurringDueDate(now.getFullYear(), now.getMonth(), expense.billingDay);
    if (expense.lastPaidMonth === currentMonth || due < today) {
      due = recurringDueDate(now.getFullYear(), now.getMonth() + 1, expense.billingDay);
    }
    const dueAt = withTodayBackup(due, now);

    const addAlert = (id: number, at: Date, title: string, body: string) => {
      if (at.getTime() <= now.getTime()) return;
      notifications.push({
        id,
        title,
        body,
        schedule: { at, allowWhileIdle: true },
        extra: { kind: 'recurring', recurringExpenseId: expense.id },
      });
    };

    const base = 20000 + index * 2;
    addAlert(base, dueAt, expense.title, `${usd.format(expense.amount)} estimado · día ${expense.billingDay}`);
    const reminder = new Date(due);
    reminder.setDate(reminder.getDate() - expense.reminderDaysBefore);
    addAlert(base + 1, reminder, `Recordatorio: ${expense.title}`, `${usd.format(expense.amount)} estimado`);
  });

  if (notifications.length > 0) await LocalNotifications.schedule({ notifications });
}
