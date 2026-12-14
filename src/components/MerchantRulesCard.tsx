import { useEffect, useState, type FormEvent } from 'react';
import { Preferences } from '@capacitor/preferences';

const CATEGORIES = ['Comida', 'Transporte', 'Hogar', 'Salud', 'Ocio', 'Otros'] as const;
const RULES_KEY = 'fiin_merchant_rules';

const cardCls = 'rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const inputCls = 'h-10 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-rose-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';

export default function MerchantRulesCard() {
  const [rules, setRules] = useState<Record<string, string>>({});
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState<string>('Comida');

  useEffect(() => {
    Preferences.get({ key: RULES_KEY })
      .then(({ value }) => {
        if (!value) return;
        const parsed: unknown = JSON.parse(value);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          setRules(parsed as Record<string, string>);
        }
      })
      .catch(() => setRules({}));
  }, []);

  const persist = async (next: Record<string, string>) => {
    setRules(next);
    await Preferences.set({ key: RULES_KEY, value: JSON.stringify(next) });
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const key = merchant.trim().toLowerCase();
    if (!key) return;
    await persist({ ...rules, [key]: category });
    setMerchant('');
  };

  const handleRemove = async (key: string) => {
    const next = { ...rules };
    delete next[key];
    await persist(next);
  };

  const entries = Object.entries(rules);

  return (
    <section className={cardCls}>
      <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Comercios automáticos</h2>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
        Asigna una categoría fija cuando una notificación incluya el nombre del comercio.
      </p>
      <form onSubmit={(e) => void handleAdd(e)} className="mt-3 flex flex-wrap gap-2">
        <input
          type="text"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          placeholder="Ej. ALESSA"
          aria-label="Nombre del comercio"
          className={`${inputCls} min-w-[140px] flex-1`}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Categoría del comercio"
          className={inputCls}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!merchant.trim()}
          className="h-10 rounded-xl bg-rose-900 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50"
        >
          Añadir
        </button>
      </form>
      {entries.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {entries.map(([key, cat]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-900/20 bg-rose-900/10 px-3 py-1 text-xs font-medium text-rose-900 dark:border-rose-400/20 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <span>{key} · {cat}</span>
              <button
                type="button"
                onClick={() => void handleRemove(key)}
                aria-label={`Eliminar ${key}`}
                className="ml-0.5 rounded-full px-1 font-bold hover:bg-rose-900/20 dark:hover:bg-rose-800/40"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
