import { useCallback, useEffect, useMemo, useState } from 'react';
import type { RecurringExpense } from '../types/finance';
import {
  subscribeRecurringExpenses, addRecurringExpense as addRecurringDoc,
  updateRecurringExpense as updateRecurringDoc, deleteRecurringExpense as removeRecurringDoc,
  payRecurringExpense as payRecurringDoc, type NewRecurringExpense,
} from '../services/financeService';

export function useRecurringExpenses(uid: string | null) {
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);

  useEffect(() => {
    if (!uid) { setRecurringExpenses([]); return; }
    return subscribeRecurringExpenses(uid, setRecurringExpenses);
  }, [uid]);

  const addRecurringExpense = useCallback((data: NewRecurringExpense) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return addRecurringDoc(uid, data);
  }, [uid]);

  const updateRecurringExpense = useCallback((id: string, data: Partial<NewRecurringExpense>) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return updateRecurringDoc(uid, id, data);
  }, [uid]);

  const deleteRecurringExpense = useCallback((id: string) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return removeRecurringDoc(uid, id);
  }, [uid]);

  const payRecurringExpense = useCallback((
    expense: RecurringExpense,
    amount: number,
    accountId: string,
    date: string,
  ) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return payRecurringDoc(uid, expense, amount, accountId, date);
  }, [uid]);

  const monthlyFixedTotal = useMemo(
    () => recurringExpenses.filter((expense) => expense.active).reduce((sum, expense) => sum + expense.amount, 0),
    [recurringExpenses],
  );

  return {
    recurringExpenses, monthlyFixedTotal,
    addRecurringExpense, updateRecurringExpense, deleteRecurringExpense, payRecurringExpense,
  };
}
