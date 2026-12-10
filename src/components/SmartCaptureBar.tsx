import { useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Camera as CameraIcon, Loader2, Mic } from 'lucide-react';
import type { Account } from '../types/finance';
import {
  parseReceiptImage, parseVoiceTransaction, type ExtractedTransaction,
} from '../services/aiReceiptService';

interface SpeechEvent { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>; }

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike; };

interface SmartCaptureBarProps {
  accounts: Account[];
  todayIso: string;
  disabled?: boolean;
  onExtracted: (data: ExtractedTransaction, accountId?: string) => void;
  onError: (message: string) => void;
}

const buttonClass = 'flex h-8 items-center gap-1 rounded-lg border border-rose-900/30 bg-rose-50/60 px-2 text-[11px] font-semibold text-rose-900 transition active:scale-95 disabled:opacity-40 dark:border-rose-300/30 dark:bg-rose-950/30 dark:text-rose-300';

const normalize = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'No se pudo procesar la captura.';

export default function SmartCaptureBar({
  accounts, todayIso, disabled = false, onExtracted, onError,
}: SmartCaptureBarProps) {
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcript, setTranscript] = useState('');
  const transcriptRef = useRef('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const failedRef = useRef(false);

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = null; recognition.onerror = null; recognition.onend = null;
    try { recognition.stop(); } catch { /* ya estaba detenido */ }
  }, []);

  const apply = (data: ExtractedTransaction) => {
    const hint = normalize(data.accountHint ?? '');
    const match = hint
      ? accounts.find((account) => {
        const name = normalize(account.name);
        return name.includes(hint) || hint.includes(name);
      })
      : undefined;
    onExtracted(data, match?.id);
  };

  const finishVoice = async (text: string) => {
    setBusy(true);
    try {
      apply(await parseVoiceTransaction(text, todayIso));
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const startVoice = () => {
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      onError('El reconocimiento de voz no está disponible en este dispositivo.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'es-EC';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = '';
      for (let index = 0; index < event.results.length; index += 1) {
        text += `${event.results[index]?.[0]?.transcript ?? ''} `;
      }
      transcriptRef.current = text.trim();
      setTranscript(transcriptRef.current);
    };
    recognition.onerror = () => {
      failedRef.current = true;
      setListening(false);
      onError('No se pudo escuchar el audio. Intenta de nuevo.');
    };
    recognition.onend = () => {
      setListening(false);
      if (failedRef.current) { failedRef.current = false; return; }
      const text = transcriptRef.current.trim();
      if (text) void finishVoice(text);
    };
    recognitionRef.current = recognition;
    transcriptRef.current = ''; failedRef.current = false;
    setTranscript('');
    try {
      recognition.start();
      setListening(true);
    } catch (error) {
      onError(errorMessage(error));
    }
  };

  const stopVoice = () => {
    try { recognitionRef.current?.stop(); } catch { /* sin grabación activa */ }
  };

  const takeReceipt = async () => {
    if (busy || listening) return;
    setBusy(true);
    try {
      const photo = await Camera.getPhoto({
        quality: 80,
        resultType: CameraResultType.Base64,
        source: CameraSource.Prompt,
      });
      if (!photo.base64String) throw new Error('No se pudo leer la imagen.');
      const mimeType = `image/${photo.format === 'jpg' ? 'jpeg' : photo.format}`;
      apply(await parseReceiptImage(photo.base64String, mimeType, todayIso));
    } catch (error) {
      if (!/cancel/i.test(errorMessage(error))) onError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
      <div className="flex gap-1.5">
        <button type="button" onClick={listening ? stopVoice : startVoice}
          disabled={disabled || busy} aria-label="Dictar movimiento por voz" className={buttonClass}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mic className={`h-3.5 w-3.5 ${listening ? 'animate-pulse' : ''}`} />}
          <span>Voz</span>
        </button>
        <button type="button" onClick={() => void takeReceipt()}
          disabled={disabled || busy || listening} aria-label="Analizar factura o comprobante" className={buttonClass}>
          <CameraIcon className="h-3.5 w-3.5" />
          <span>Factura</span>
        </button>
      </div>
      {(transcript || listening || busy) && (
        <p className="max-w-[230px] break-words text-left text-[10px] leading-tight text-rose-900/80 dark:text-rose-300/80">
          {busy ? 'Procesando…' : transcript || 'Escuchando…'}
        </p>
      )}
    </div>
  );
}
