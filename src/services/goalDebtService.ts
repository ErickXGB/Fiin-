import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Debt, SavingsGoal } from '../types/finance';

export type NewSavingsGoal = Omit<SavingsGoal, 'id' | 'createdAt'>;
export type NewDebt = Omit<Debt, 'id' | 'createdAt'>;

const goalsCol = (uid: string) => collection(db, 'users', uid, 'savingsGoals');
const debtsCol = (uid: string) => collection(db, 'users', uid, 'debts');
const accountsCol = (uid: string) => collection(db, 'users', uid, 'accounts');
const transactionsCol = (uid: string) => collection(db, 'users', uid, 'transactions');

const toModel = <T>(snap: QueryDocumentSnapshot<DocumentData>): T =>
  ({ id: snap.id, ...snap.data() }) as T;

const toDateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function getNextDueDate(
  currentDueDate: string,
  frequency: 'weekly' | 'monthly',
): string {
  const [year, month, day] = currentDueDate.split('-').map(Number);
  if (!year || !month || !day) return currentDueDate;

  if (frequency === 'weekly') {
    return toDateKey(new Date(year, month - 1, day + 7));
  }

  const lastDay = new Date(year, month + 1, 0).getDate();
  return toDateKey(new Date(year, month, Math.min(day, lastDay)));
}

export function subscribeGoals(
  uid: string,
  onData: (goals: SavingsGoal[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(goalsCol(uid), (snap) => onData(snap.docs.map((d) => toModel<SavingsGoal>(d))), onError);
}

export function subscribeDebts(
  uid: string,
  onData: (debts: Debt[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(debtsCol(uid), (snap) => onData(snap.docs.map((d) => toModel<Debt>(d))), onError);
}

export async function createGoal(uid: string, data: NewSavingsGoal): Promise<string> {
  const ref = await addDoc(goalsCol(uid), { ...data, createdAt: Date.now() });
  return ref.id;
}

export async function updateGoal(
  uid: string,
  id: string,
  data: Partial<NewSavingsGoal>,
): Promise<void> {
  await updateDoc(doc(goalsCol(uid), id), data);
}

export async function deleteGoal(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(goalsCol(uid), id));
}

export async function createDebt(uid: string, data: NewDebt): Promise<string> {
  const ref = await addDoc(debtsCol(uid), {
    ...data, frequency: data.frequency ?? 'once', createdAt: Date.now(),
  });
  return ref.id;
}

export async function updateDebt(
  uid: string,
  id: string,
  data: Partial<NewDebt>,
): Promise<void> {
  await updateDoc(doc(debtsCol(uid), id), data);
}

export async function deleteDebt(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(debtsCol(uid), id));
}

export async function contributeToGoal(
  uid: string,
  goalId: string,
  amount: number,
  accountId: string,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(goalsCol(uid), goalId), { currentAmount: increment(amount) });
  batch.set(doc(accountsCol(uid), accountId), { balance: increment(-amount) }, { merge: true });
  batch.set(doc(transactionsCol(uid)), {
    type: 'expense', amount, category: 'Ahorro', date: toDateKey(new Date()),
    note: 'Aporte a meta', accountId, goalId, createdAt: Date.now(),
  });
  await batch.commit();
}

export async function payDebt(
  uid: string,
  debtId: string,
  amount: number,
  accountId: string,
  isCompleted: boolean,
): Promise<void> {
  const ref = doc(debtsCol(uid), debtId);
  const debt = (await getDoc(ref)).data() as Debt | undefined;
  const nextPaid = (debt?.paidAmount ?? 0) + amount;
  const frequency = debt?.frequency ?? 'once';
  const completed = isCompleted || (debt ? nextPaid >= debt.totalAmount : false);
  const update: { paidAmount: ReturnType<typeof increment>; status?: 'paid'; dueDate?: string } = {
    paidAmount: increment(amount),
  };

  if (completed) update.status = 'paid';
  if (debt && nextPaid < debt.totalAmount && (frequency === 'weekly' || frequency === 'monthly')) {
    update.dueDate = getNextDueDate(debt.dueDate, frequency);
  }

  const batch = writeBatch(db);
  batch.update(ref, update);
  batch.set(doc(accountsCol(uid), accountId), { balance: increment(-amount) }, { merge: true });
  batch.set(doc(transactionsCol(uid)), {
    type: 'expense', amount, category: 'Deuda', date: toDateKey(new Date()),
    note: 'Pago de deuda', accountId, debtId, createdAt: Date.now(),
  });
  await batch.commit();
}
