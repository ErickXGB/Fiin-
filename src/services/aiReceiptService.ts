import { GoogleGenAI } from '@google/genai';

export interface ExtractedTransaction {
  type: 'expense' | 'income';
  amount: number;
  category: string;
  note: string;
  date?: string;
  accountHint?: string;
}

const MODEL = 'gemini-3.5-flash-lite';
const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
const EXPENSE_CATEGORIES = ['Comida', 'Transporte', 'Hogar', 'Ocio', 'Salud', 'Otros'];
const INCOME_CATEGORIES = ['Salario', 'Extra', 'Ventas', 'Regalo', 'Otros'];

const isRealDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

const normalize = (raw: unknown, todayIso: string): ExtractedTransaction => {
  if (!raw || typeof raw !== 'object') throw new Error('Gemini devolvió una respuesta inválida.');
  const value = raw as Partial<ExtractedTransaction>;
  const amount = Number(String(value.amount ?? '').replace(',', '.').trim());
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('No se pudo detectar un monto válido.');
  }
  const type = value.type === 'income' ? 'income' : 'expense';
  const allowed = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const category = allowed.includes(String(value.category))
    ? String(value.category)
    : (type === 'income' ? 'Extra' : 'Otros');
  const note = typeof value.note === 'string' ? value.note.trim().slice(0, 40) : '';
  const date = isRealDate(value.date) && value.date >= '2020-01-01' && value.date <= todayIso
    ? value.date
    : undefined;
  const accountHint = typeof value.accountHint === 'string' && value.accountHint.trim()
    ? value.accountHint.trim()
    : undefined;
  return { type, amount: Math.round(amount * 100) / 100, category, note, date, accountHint };
};

const parseJson = (text: string | undefined, todayIso: string): ExtractedTransaction => {
  if (!text) throw new Error('Gemini no devolvió contenido.');
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
  try {
    return normalize(JSON.parse(clean), todayIso);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Gemini devolvió un JSON inválido.');
    throw error;
  }
};

const commonRules = (todayIso: string): string => `
Hoy es ${todayIso}. Responde SOLO con JSON válido, sin markdown, con esta forma:
{"type":"expense|income","amount":number,"category":string,"note":string,"date":"YYYY-MM-DD","accountHint":string}
Reglas:
- amount debe ser el monto final en USD, mayor que 0.
- category debe ser exactamente una de estas listas:
  expense: ${EXPENSE_CATEGORIES.join(', ')}.
  income: ${INCOME_CATEGORIES.join(', ')}.
- note debe ser breve (máximo 40 caracteres), limpia y útil para el usuario.
- date es opcional: úsala solo si se menciona o se lee una fecha real; resuélvela respecto a ${todayIso}, sin fechas futuras.
- accountHint es opcional: banco, tarjeta o forma de pago mencionada (por ejemplo "Produbanco", "Pichincha", "Efectivo", "DeUna").`;

export async function parseVoiceTransaction(
  transcript: string,
  todayIso: string,
): Promise<ExtractedTransaction> {
  const prompt = `Eres un asistente financiero para Ecuador. Interpreta una frase dictada en español ecuatoriano.
Ejemplos:
- "me pagaron 40 de un trabajo en produbanco" => income, amount 40, category Extra, note "Trabajo", accountHint "PRODUBANCO".
- "gasté 3.50 en comida" => expense, amount 3.50, category Comida, note "Comida".
- "pagué 25 de luz con efectivo" => expense, amount 25, category Hogar, note "Luz", accountHint "Efectivo".
${commonRules(todayIso)}
Frase: "${transcript}"`;
  return parseJson(await generate([{ text: prompt }]), todayIso);
}

export async function parseReceiptImage(
  base64Data: string,
  mimeType: string,
  todayIso: string,
): Promise<ExtractedTransaction> {
  const prompt = `Analiza esta imagen de factura, ticket o comprobante de transferencia de Ecuador.
Extrae el MONTO TOTAL FINAL realmente pagado, nunca el subtotal, el IVA aislado ni un saldo anterior.
Si hay descuentos, propina o impuestos, usa el total a pagar. Usa el comercio o motivo para note.
Si es una transferencia, deduce si el dinero salió (expense) o entró (income) según el comprobante.
${commonRules(todayIso)}`;
  return parseJson(
    await generate([{ inlineData: { data: base64Data, mimeType } }, { text: prompt }]),
    todayIso,
  );
}

async function generate(parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }>) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json' },
  });
  return response.text;
}
