import { useCallback, useEffect, useState } from 'react';
import type { Debt, SavingsGoal } from '../types/finance';
import {
  subscribeGoals, subscribeDebts, createGoal, updateSavingsGoal, deleteSavingsGoal,
  createDebt, updateDebt, deleteDebt, contributeToGoal as contributeDoc,
  payDebt as payDebtDoc, type NewSavingsGoal, type NewDebt,
} from '../services/financeService';
import { scheduleDebtReminders } from '../services/notificationService';

export function useGoalsDebts(uid: string | null) {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);

  useEffect(() => {
    if (!uid) { setGoals([]); setDebts([]); return; }
    const unsubGoals = subscribeGoals(uid, setGoals);
    const unsubDebts = subscribeDebts(uid, setDebts);
    return () => { unsubGoals(); unsubDebts(); };
  }, [uid]);

  const addGoal = useCallback((data: NewSavingsGoal) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return createGoal(uid, data);
  }, [uid]);

  const editGoal = useCallback((id: string, data: Partial<NewSavingsGoal>) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return updateSavingsGoal(uid, id, data);
  }, [uid]);

  const removeGoal = useCallback((id: string) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return deleteSavingsGoal(uid, id);
  }, [uid]);

  const addDebt = useCallback((data: NewDebt) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return createDebt(uid, data);
  }, [uid]);

  const editDebt = useCallback(async (id: string, data: Partial<NewDebt>) => {
    if (!uid) throw new Error('Usuario no autenticado');
    await updateDebt(uid, id, data);
    const next = debts.map((debt) => (debt.id === id ? { ...debt, ...data } : debt));
    void scheduleDebtReminders(next).catch(() => undefined);
  }, [uid, debts]);

  const removeDebt = useCallback(async (id: string) => {
    if (!uid) throw new Error('Usuario no autenticado');
    await deleteDebt(uid, id);
    void scheduleDebtReminders(debts.filter((debt) => debt.id !== id)).catch(() => undefined);
  }, [uid, debts]);

  const contribute = useCallback((goalId: string, amount: number, accountId: string) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return contributeDoc(uid, goalId, amount, accountId);
  }, [uid]);

  const pay = useCallback((debtId: string, amount: number, accountId: string, isCompleted: boolean) => {
    if (!uid) throw new Error('Usuario no autenticado');
    return payDebtDoc(uid, debtId, amount, accountId, isCompleted);
  }, [uid]);

  return {
    goals, debts,
    addGoal, editGoal, removeGoal, addDebt, editDebt, removeDebt,
    contributeToGoal: contribute, payDebt: pay,
  };
}
