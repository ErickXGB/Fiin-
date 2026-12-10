import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import type { RecurringExpense } from '../types/finance';

export type NewRecurringExpense = Omit<RecurringExpense, 'id' | 'createdAt'>;

const recurringCol = (uid: string) => collection(db, 'users', uid, 'recurringExpenses');
const accountsCol = (uid: string) => collection(db, 'users', uid, 'accounts');
const transactionsCol = (uid: string) => collection(db, 'users', uid, 'transactions');

const toModel = <T>(snap: QueryDocumentSnapshot<DocumentData>): T =>
  ({ id: snap.id, ...snap.data() }) as T;

export function subscribeRecurringExpenses(
  uid: string,
  onData: (expenses: RecurringExpense[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    recurringCol(uid),
    (snap) => onData(snap.docs.map((d) => toModel<RecurringExpense>(d))),
    onError,
  );
}

export async function addRecurringExpense(
  uid: string,
  data: NewRecurringExpense,
): Promise<string> {
  const ref = await addDoc(recurringCol(uid), { ...data, createdAt: Date.now() });
  return ref.id;
}

export async function updateRecurringExpense(
  uid: string,
  id: string,
  data: Partial<NewRecurringExpense>,
): Promise<void> {
  await updateDoc(doc(recurringCol(uid), id), data);
}

export async function deleteRecurringExpense(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(recurringCol(uid), id));
}

export async function payRecurringExpense(
  uid: string,
  expense: RecurringExpense,
  amount: number,
  accountId: string,
  date: string,
): Promise<string> {
  const month = date.slice(0, 7);
  const ref = doc(transactionsCol(uid));
  const batch = writeBatch(db);

  batch.set(ref, {
    type: 'expense',
    amount,
    category: expense.category,
    date,
    note: expense.title,
    accountId,
    recurringExpenseId: expense.id,
    createdAt: Date.now(),
  });
  batch.set(doc(accountsCol(uid), accountId), { balance: increment(-amount) }, { merge: true });
  batch.update(doc(recurringCol(uid), expense.id), { lastPaidMonth: month });
  await batch.commit();
  return ref.id;
}
