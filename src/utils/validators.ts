export interface DateValidationOptions {
  allowPast?: boolean;
  minYear?: number;
  maxYearsAhead?: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (value: number): string => String(value).padStart(2, '0');

export const todayKey = (): string => {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const maxFutureKey = (years = 10): string =>
  `${new Date().getFullYear() + years}-12-31`;

export function validateAmount(amount: number, max = 1000000): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return 'El monto debe ser un número mayor a 0.';
  if (amount > max) return `El monto no puede superar ${max}.`;
  return null;
}

export function validateText(text: string, label: string, min = 2, max = 60): string | null {
  const value = (text ?? '').trim();
  if (!value) return `${label} es obligatorio.`;
  if (value.length < min) return `${label} debe tener al menos ${min} caracteres.`;
  if (value.length > max) return `${label} no puede superar ${max} caracteres.`;
  return null;
}

export function validateDate(dateStr: string, options: DateValidationOptions = {}): string | null {
  if (!DATE_RE.test(dateStr)) return 'La fecha debe tener el formato YYYY-MM-DD.';
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return 'La fecha no es válida.';
  }
  const allowPast = options.allowPast ?? false;
  const minYear = options.minYear ?? (allowPast ? 2020 : new Date().getFullYear());
  const maxYear = new Date().getFullYear() + (options.maxYearsAhead ?? 10);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (year < minYear) return `La fecha no puede ser anterior a ${minYear}.`;
  if (year > maxYear) return 'La fecha está demasiado lejos en el futuro.';
  if (!allowPast && date < today) return 'La fecha debe ser hoy o posterior.';
  if (allowPast && date > today) return 'La fecha no puede ser futura.';
  return null;
}

export function validateTransfer(
  fromId: string,
  toId: string,
  amount: number,
  fromBalance: number,
): string | null {
  const amountError = validateAmount(amount);
  if (amountError) return amountError;
  if (!fromId || !toId) return 'Selecciona la cuenta de origen y destino.';
  if (fromId === toId) return 'La cuenta de origen y destino deben ser diferentes.';
  if (!Number.isFinite(fromBalance) || amount > fromBalance) {
    return 'Saldo insuficiente en la cuenta de origen.';
  }
  return null;
}

export function validateRecurringDay(day: number): string | null {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return 'El día de cobro debe ser un entero entre 1 y 31.';
  }
  return null;
}
