import { useState } from 'react';
import { Camera, Mic, Plus, X } from 'lucide-react';

interface Props {
  onManual: () => void;
  onVoice: () => void;
  onReceipt: () => void;
}

const actionClass =
  'flex h-14 w-14 items-center justify-center rounded-full bg-rose-900 text-white shadow-lg shadow-rose-900/30 transition-transform active:scale-95 dark:bg-rose-800 dark:shadow-rose-950/40';

export default function FloatingActionMenu({ onManual, onVoice, onReceipt }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const choose = (action: () => void) => { setIsOpen(false); action(); };
  const handleMain = () => { if (isOpen) { setIsOpen(false); onManual(); } else setIsOpen(true); };

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-30 bg-black/20" onClick={() => setIsOpen(false)} role="presentation" />
      )}
      <div className="fixed bottom-20 right-5 z-40 flex flex-col items-center gap-3">
        {isOpen && (
          <>
            <button type="button" onClick={() => setIsOpen(false)} aria-label="Cerrar menú"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-900 text-white shadow-lg shadow-rose-900/30 active:scale-95 dark:bg-rose-800">
              <X className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => choose(onVoice)} aria-label="Ingreso por voz" className={actionClass}>
              <Mic className="h-6 w-6" />
            </button>
            <button type="button" onClick={() => choose(onReceipt)} aria-label="Factura o recibo" className={actionClass}>
              <Camera className="h-6 w-6" />
            </button>
          </>
        )}
        <button type="button" onClick={handleMain} aria-label="Nueva transacción" aria-expanded={isOpen}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-900 text-white shadow-lg shadow-rose-900/30 transition-transform active:scale-95 dark:bg-rose-800 dark:shadow-rose-950/40">
          <Plus className="h-8 w-8" />
        </button>
      </div>
    </>
  );
}
