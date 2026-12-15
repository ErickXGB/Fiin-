import { doc, increment, updateDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Transaction } from '../types/finance';

interface TransactionEdit {
  amount: number;
  category: string;
  note: string;
}

export async function updateTransactionAndBalance(
  tx: Transaction,
  edit: TransactionEdit,
  oldAmount = tx.amount,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !tx.id) throw new Error('No se pudo identificar el movimiento.');
  const rawSubject = (tx as Transaction & { rawSubject?: string }).rawSubject;
  await updateDoc(doc(db, 'users', uid, 'transactions', tx.id), {
    amount: edit.amount,
    category: edit.category,
    note: edit.note,
    ...(rawSubject ? { rawSubject } : {}),
  });
  if (!tx.accountId || oldAmount === edit.amount) return;
  if (tx.type === 'expense') {
    await updateDoc(doc(db, 'users', uid, 'accounts', tx.accountId), {
      balance: increment(oldAmount - edit.amount),
    });
  } else if (tx.type === 'income') {
    await updateDoc(doc(db, 'users', uid, 'accounts', tx.accountId), {
      balance: increment(edit.amount - oldAmount),
    });
  } else if (tx.type === 'transfer') {
    await updateDoc(doc(db, 'users', uid, 'accounts', tx.accountId), {
      balance: increment(oldAmount - edit.amount),
    });
    if (tx.toAccountId) {
      await updateDoc(doc(db, 'users', uid, 'accounts', tx.toAccountId), {
        balance: increment(edit.amount - oldAmount),
      });
    }
  }
}
