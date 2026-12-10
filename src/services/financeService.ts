import {
  addDoc, collection, deleteDoc, doc, getDoc, increment, onSnapshot, orderBy, query,
  updateDoc, writeBatch, type DocumentData, type QueryDocumentSnapshot, type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Budget, Transaction } from '../types/finance';

export type NewBudget = Omit<Budget, 'id' | 'createdAt'>;
export type NewTransaction = Omit<Transaction, 'id' | 'createdAt'>;

type TimestampLike = { toMillis?: () => number; seconds?: number };

export const normalizeMs = (value: unknown): number => {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object') {
    const ts = value as TimestampLike;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  return 0;
};

export const sortTransactions = (a: Transaction, b: Transaction): number =>
  b.date.localeCompare(a.date) || normalizeMs(b.createdAt) - normalizeMs(a.createdAt);

const budgetsCol = (uid: string) => collection(db, 'users', uid, 'budgets');
const transactionsCol = (uid: string) => collection(db, 'users', uid, 'transactions');
const accountsCol = (uid: string) => collection(db, 'users', uid, 'accounts');
const goalsCol = (uid: string) => collection(db, 'users', uid, 'savingsGoals');
const debtsCol = (uid: string) => collection(db, 'users', uid, 'debts');
const toModel = <T>(snap: QueryDocumentSnapshot<DocumentData>): T =>
  ({ id: snap.id, ...snap.data() }) as T;

export function subscribeBudgets(
  uid: string,
  onData: (budgets: Budget[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(budgetsCol(uid), orderBy('startDate', 'desc')),
    (snap) => onData(snap.docs.map((d) => toModel<Budget>(d))),
    onError,
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (transactions: Transaction[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(transactionsCol(uid), orderBy('date', 'desc')),
    (snap) => onData(snap.docs.map((d) => {
      const tx = toModel<Transaction>(d);
      return { ...tx, createdAt: normalizeMs(tx.createdAt) };
    }).sort(sortTransactions)),
    onError,
  );
}

export async function createBudget(uid: string, data: NewBudget): Promise<string> {
  const ref = await addDoc(budgetsCol(uid), { ...data, createdAt: Date.now() });
  return ref.id;
}

export async function updateBudget(uid: string, id: string, data: Partial<NewBudget>): Promise<void> {
  await updateDoc(doc(budgetsCol(uid), id), data);
}

export async function deleteBudget(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(budgetsCol(uid), id));
}

export async function createTransaction(uid: string, data: NewTransaction): Promise<string> {
  const createdAt = Date.now();
  const clean = Object.fromEntries(Object.entries(data).filter(([key, value]) =>
    value !== undefined && !(key === 'note' && value === '') && !(key === 'toAccountId' && data.type !== 'transfer')));
  if (data.type === 'transfer') {
    if (!data.accountId || !data.toAccountId || data.accountId === data.toAccountId) throw new Error('Transferencia inválida');
    const batch = writeBatch(db);
    const ref = doc(transactionsCol(uid));
    batch.set(ref, { ...clean, createdAt });
    batch.set(doc(accountsCol(uid), data.accountId), { balance: increment(-data.amount) }, { merge: true });
    batch.set(doc(accountsCol(uid), data.toAccountId), { balance: increment(data.amount) }, { merge: true });
    await batch.commit();
    return ref.id;
  }
  const batch = writeBatch(db);
  const ref = doc(transactionsCol(uid));
  batch.set(ref, { ...clean, createdAt });
  if (data.accountId) {
    const delta = data.type === 'income' ? data.amount : -data.amount;
    batch.set(doc(accountsCol(uid), data.accountId), { balance: increment(delta) }, { merge: true });
  }
  await batch.commit();
  return ref.id;
}

export async function updateTransaction(uid: string, id: string, data: Partial<NewTransaction>): Promise<void> {
  await updateDoc(doc(transactionsCol(uid), id), data);
}

type TransactionSnapshot = Pick<Transaction,
  'accountId' | 'toAccountId' | 'type' | 'amount' | 'goalId' | 'debtId' | 'recurringExpenseId'>;

export async function deleteTransaction(uid: string, id: string, tx?: TransactionSnapshot): Promise<void> {
  const ref = doc(transactionsCol(uid), id);
  const details = tx ?? ((await getDoc(ref)).data() as TransactionSnapshot | undefined);
  const batch = writeBatch(db);
  batch.delete(ref);
  if (details?.type === 'transfer' && details.accountId && details.toAccountId) {
    batch.update(doc(accountsCol(uid), details.accountId), { balance: increment(details.amount) });
    batch.update(doc(accountsCol(uid), details.toAccountId), { balance: increment(-details.amount) });
    await batch.commit();
    return;
  }
  if (details?.accountId) {
    const delta = details.type === 'income' ? -details.amount : details.amount;
    batch.update(doc(accountsCol(uid), details.accountId), { balance: increment(delta) });
  }
  if (details?.goalId) batch.update(doc(goalsCol(uid), details.goalId), { currentAmount: increment(-details.amount) });
  if (details?.debtId) batch.update(doc(debtsCol(uid), details.debtId), { paidAmount: increment(-details.amount), status: 'pending' });
  if (details?.recurringExpenseId) batch.update(doc(db, 'users', uid, 'recurringExpenses', details.recurringExpenseId), { lastPaidMonth: null });
  await batch.commit();
}

export { subscribeGoals, subscribeDebts, createGoal, updateGoal, deleteGoal, createDebt, updateDebt,
  deleteDebt, updateGoal as updateSavingsGoal, deleteGoal as deleteSavingsGoal,
  contributeToGoal, payDebt, getNextDueDate, type NewSavingsGoal, type NewDebt } from './goalDebtService';
export { subscribeRecurringExpenses, addRecurringExpense, updateRecurringExpense,
  deleteRecurringExpense, payRecurringExpense, type NewRecurringExpense } from './recurringExpenseService';
