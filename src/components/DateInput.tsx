import { useRef } from 'react';
import { Calendar } from 'lucide-react';

interface DateInputProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
}

const base =
  'h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 pr-10 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 [&::-webkit-calendar-picker-indicator]:opacity-0';

export default function DateInput({
  value, onChange, min, max, required, className = '', ariaLabel,
}: DateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    try {
      inputRef.current?.showPicker?.();
    } catch {
      // El navegador puede bloquear showPicker fuera de un gesto de usuario.
    }
  };

  return (
    <div className="relative" onClick={openPicker}>
      <input
        ref={inputRef}
        type="date"
        value={value}
        min={min}
        max={max}
        required={required}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.value)}
        onFocus={openPicker}
        className={`${base} ${className}`}
      />
      <Calendar
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
      />
    </div>
  );
}
