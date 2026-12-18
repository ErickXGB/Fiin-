export type TransactionType = 'expense' | 'income' | 'transfer';

export type ExpenseCategory = string;

export type BudgetPeriod = 'weekly' | 'monthly';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color?: string;
  icon?: string;
}

export interface Budget {
  id: string;
  period: BudgetPeriod;
  limitAmount: number;
  /** Lunes de la semana o día 1 del mes, en formato YYYY-MM-DD. */
  startDate: string;
  categoryLimits?: Record<string, number>;
  createdAt?: number;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank';
  /** Subtipo de cuenta bancaria; si falta se asume 'bank'. */
  kind?: 'bank' | 'savings' | 'card';
  balance: number;
  color?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  /** Fecha local en formato YYYY-MM-DD. */
  date: string;
  note: string;
  accountId?: string;
  /** Cuenta destino (solo transferencias). */
  toAccountId?: string;
  /** Meta de ahorro asociada a un aporte. */
  goalId?: string;
  /** Deuda asociada a un pago. */
  debtId?: string;
  /** Gasto fijo recurrente asociado a un pago. */
  recurringExpenseId?: string;
  /** Transacción registrada automáticamente desde notificaciones bancarias. */
  autoDetected?: boolean;
  createdAt?: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  color?: string;
  createdAt?: unknown;
}

export type DebtFrequency = 'once' | 'weekly' | 'monthly';

export interface Debt {
  id: string;
  title: string;
  personOrEntity: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  reminderDaysBefore: number;
  status: 'pending' | 'paid';
  accountId?: string;
  /** Por defecto 'once'. */
  frequency?: DebtFrequency;
  totalInstallments?: number;
  installmentAmount?: number;
  createdAt?: unknown;
}

export interface RecurringExpense {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  /** Día de cobro, entero del 1 al 31. */
  billingDay: number;
  reminderDaysBefore: number;
  accountId?: string;
  /** Mes pagado en formato YYYY-MM. */
  lastPaidMonth?: string;
  active: boolean;
  createdAt?: unknown;
}
