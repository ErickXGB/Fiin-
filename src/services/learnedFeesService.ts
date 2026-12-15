import { Preferences } from '@capacitor/preferences';
import type { Transaction } from '../types/finance';

const KEY = 'fiin_learned_fees';
type TxWithSubject = Transaction & { rawSubject?: string; source?: string; origin?: string; sourcePackage?: string; bankNotification?: boolean };
export type LearnedFees = Record<string, number>;

const normalize = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, ' ');

export async function getLearnedFees(): Promise<LearnedFees> {
  const { value } = await Preferences.get({ key: KEY });
  if (!value) return {};
  try {
    return JSON.parse(value) as LearnedFees;
  } catch {
    return {};
  }
}

async function saveFees(fees: LearnedFees): Promise<void> {
  await Preferences.set({ key: KEY, value: JSON.stringify(fees) });
}

export async function getLearnedFee(subject: string): Promise<number> {
  const fees = await getLearnedFees();
  return fees[normalize(subject)] ?? 0;
}

export async function applyFeeLearning(tx: Transaction, oldAmount: number, newAmount: number): Promise<void> {
  if (tx.type !== 'expense') return;
  const subject = (tx as TxWithSubject).rawSubject?.trim();
  const source = String((tx as TxWithSubject).source ?? (tx as TxWithSubject).origin ?? (tx as TxWithSubject).sourcePackage ?? '').toLowerCase();
  const fromBank = Boolean(subject) || Boolean((tx as TxWithSubject).bankNotification)
    || source.includes('bank') || source.includes('notif');
  const fallback = (tx.note || '').replace(/\s*\(\+\$[\d.]+ comisión\)$/i, '');
  const raw = subject || (fromBank ? fallback : '');
  const key = raw ? normalize(raw) : '';
  if (!key) return;
  const diff = Number((newAmount - oldAmount).toFixed(2));
  if (diff > 0 && diff <= 2.5) {
    const fees = await getLearnedFees();
    fees[key] = diff;
    await saveFees(fees);
    return;
  }
  if (diff < 0) {
    const fees = await getLearnedFees();
    const fee = fees[key];
    if (fee && Math.abs(newAmount - (oldAmount - fee)) < 0.01) {
      delete fees[key];
      await saveFees(fees);
    }
  }
}
