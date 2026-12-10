import { describe, expect, it } from 'vitest';
import {
  validateAmount,
  validateDate,
  validateRecurringDay,
  validateText,
  validateTransfer,
} from './validators';

describe('validators', () => {
  describe('validateAmount', () => {
    it('rechaza montos menores o iguales a 0, NaN o infinitos', () => {
      expect(validateAmount(0)).toBe('El monto debe ser un número mayor a 0.');
      expect(validateAmount(-50)).toBe('El monto debe ser un número mayor a 0.');
      expect(validateAmount(Number.NaN)).toBe('El monto debe ser un número mayor a 0.');
      expect(validateAmount(Number.POSITIVE_INFINITY)).toBe('El monto debe ser un número mayor a 0.');
    });

    it('rechaza montos que superen el tope', () => {
      expect(validateAmount(1000001, 1000000)).toContain('no puede superar');
    });

    it('acepta montos positivos válidos', () => {
      expect(validateAmount(150.5)).toBeNull();
    });
  });

  describe('validateText', () => {
    it('rechaza textos vacíos o solo espacios', () => {
      expect(validateText('   ', 'Nombre')).toBe('Nombre es obligatorio.');
      expect(validateText('', 'Título')).toBe('Título es obligatorio.');
    });

    it('rechaza textos que no cumplan la longitud mínima o máxima', () => {
      expect(validateText('a', 'Nombre', 2)).toContain('al menos 2 caracteres');
      expect(validateText('a'.repeat(61), 'Nota', 1, 60)).toContain('no puede superar');
    });

    it('acepta textos válidos', () => {
      expect(validateText('Préstamo auto', 'Título')).toBeNull();
    });
  });

  describe('validateDate', () => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

    const yesterdayDate = new Date(today);
    yesterdayDate.setDate(today.getDate() - 1);
    const yesterdayStr = `${yesterdayDate.getFullYear()}-${pad(yesterdayDate.getMonth() + 1)}-${pad(yesterdayDate.getDate())}`;

    const tomorrowDate = new Date(today);
    tomorrowDate.setDate(today.getDate() + 1);
    const tomorrowStr = `${tomorrowDate.getFullYear()}-${pad(tomorrowDate.getMonth() + 1)}-${pad(tomorrowDate.getDate())}`;

    it('rechaza formato inválido o fechas imposibles', () => {
      expect(validateDate('2026/05/10')).toBe('La fecha debe tener el formato YYYY-MM-DD.');
      expect(validateDate('2026-02-31')).toBe('La fecha no es válida.');
    });

    it('rechaza deudas o metas con fecha de 2006 o de ayer (allowPast: false)', () => {
      expect(validateDate('2006-05-10', { allowPast: false })).toContain('no puede ser anterior');
      expect(validateDate(yesterdayStr, { allowPast: false })).toBe('La fecha debe ser hoy o posterior.');
    });

    it('acepta deudas o metas con fecha de hoy o futura', () => {
      expect(validateDate(todayStr, { allowPast: false })).toBeNull();
      expect(validateDate(tomorrowStr, { allowPast: false })).toBeNull();
    });

    it('para movimientos históricos (allowPast: true), rechaza fechas futuras o anteriores a 2020', () => {
      expect(validateDate('2019-12-31', { allowPast: true, minYear: 2020 })).toContain('no puede ser anterior a 2020');
      expect(validateDate(tomorrowStr, { allowPast: true })).toBe('La fecha no puede ser futura.');
      expect(validateDate(todayStr, { allowPast: true })).toBeNull();
      expect(validateDate(yesterdayStr, { allowPast: true })).toBeNull();
    });
  });

  describe('validateTransfer', () => {
    it('rechaza transferencia a la misma cuenta o con cuentas vacías', () => {
      expect(validateTransfer('acc1', 'acc1', 50, 100)).toBe('La cuenta de origen y destino deben ser diferentes.');
      expect(validateTransfer('', 'acc2', 50, 100)).toBe('Selecciona la cuenta de origen y destino.');
    });

    it('rechaza montos con saldo insuficiente', () => {
      expect(validateTransfer('acc1', 'acc2', 150, 100)).toBe('Saldo insuficiente en la cuenta de origen.');
    });

    it('acepta transferencias válidas', () => {
      expect(validateTransfer('acc1', 'acc2', 50, 100)).toBeNull();
    });
  });

  describe('validateRecurringDay', () => {
    it('rechaza 0, 32 o no enteros', () => {
      expect(validateRecurringDay(0)).toBe('El día de cobro debe ser un entero entre 1 y 31.');
      expect(validateRecurringDay(32)).toBe('El día de cobro debe ser un entero entre 1 y 31.');
      expect(validateRecurringDay(15.5)).toBe('El día de cobro debe ser un entero entre 1 y 31.');
    });

    it('acepta 15 y días dentro de 1 a 31', () => {
      expect(validateRecurringDay(15)).toBeNull();
      expect(validateRecurringDay(1)).toBeNull();
      expect(validateRecurringDay(31)).toBeNull();
    });
  });
});
