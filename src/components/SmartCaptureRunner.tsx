import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { SpeechRecognition } from '@capgo/capacitor-speech-recognition';
import { parseReceiptImage, parseVoiceTransaction, type ExtractedTransaction } from '../services/aiReceiptService';
import type { Account } from '../types/finance';

type WebSpeech = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void;
};

interface Props {
  active: boolean; mode: 'voice' | 'receipt' | null;
  accounts: Account[]; todayIso: string;
  onExtracted: (data: ExtractedTransaction, matchedAccountId?: string) => void;
  onError: (message: string) => void;
}

const matchAccount = (hint: string | undefined, accounts: Account[]) => {
  if (!hint) return undefined;
  const lower = hint.toLowerCase();
  return accounts.find((a) => {
    const name = a.name.toLowerCase();
    return name.includes(lower) || lower.includes(name) || (lower.includes('efectivo') && (a.type === 'cash' || name.includes('billetera')));
  })?.id;
};

export default function SmartCaptureRunner({ active, mode, accounts, todayIso, onExtracted, onError }: Props) {
  const [status, setStatus] = useState(''); const [transcript, setTranscript] = useState('');
  const latest = useRef({ accounts, todayIso, onExtracted, onError });
  latest.current = { accounts, todayIso, onExtracted, onError };
  const runId = useRef(0); const stopVoice = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active || !mode) {
      setStatus(''); setTranscript(''); stopVoice.current?.(); stopVoice.current = null; return;
    }
    const id = ++runId.current;
    setStatus(mode === 'voice' ? 'Escuchando…' : 'Abriendo cámara…'); setTranscript('');

    const fail = (error: unknown, fallback: string) => {
      if (id !== runId.current) return;
      setStatus('');
      latest.current.onError(error instanceof Error ? error.message : fallback);
    };

    const finishVoice = async (text: string) => {
      if (id !== runId.current) return;
      if (!text.trim()) { setStatus(''); setTranscript(''); return; }
      setStatus('Interpretando…');
      try {
        const data = await parseVoiceTransaction(text, latest.current.todayIso);
        if (id !== runId.current) return;
        latest.current.onExtracted(data, matchAccount(data.accountHint, latest.current.accounts));
        setStatus('');
        setTranscript('');
      } catch (error) {
        fail(error, 'No se pudo interpretar el audio.');
      }
    };

    const startNative = async () => {
      await SpeechRecognition.requestPermissions();
      if (id !== runId.current) return;
      let text = ''; let remove = () => {}; let done = false;
      let pause: ReturnType<typeof setTimeout> | undefined; let max: ReturnType<typeof setTimeout> | undefined;
      const stop = () => {
        if (done) return;
        done = true;
        if (pause) clearTimeout(pause); if (max) clearTimeout(max);
        void SpeechRecognition.stop().catch(() => undefined);
        remove();
        void finishVoice(text);
      };
      const partial = await SpeechRecognition.addListener('partialResults', (data) => {
        const next = data.matches?.[0]?.trim() ?? '';
        if (!next) return;
        text = next;
        setTranscript(next);
        if (pause) clearTimeout(pause);
        pause = setTimeout(stop, 1500);
      });
      remove = () => { void partial.remove(); }; max = setTimeout(stop, 15000); stopVoice.current = stop;
      if (id !== runId.current) { stop(); return; }
      await SpeechRecognition.start({ language: 'es-EC', partialResults: true, popup: false });
    };

    const startWeb = () => {
      const Ctor = (window as unknown as { webkitSpeechRecognition?: new () => WebSpeech }).webkitSpeechRecognition;
      if (!Ctor) { latest.current.onError('El reconocimiento de voz no está disponible en este navegador.'); return; }
      const recognition = new Ctor();
      let text = ''; let failed = false;
      recognition.lang = 'es-EC'; recognition.interimResults = true; recognition.continuous = false;
      recognition.onresult = (event) => {
        text = event.results[0]?.[0]?.transcript ?? '';
        setTranscript(text);
      };
      recognition.onerror = () => {
        failed = true;
        if (id === runId.current) latest.current.onError('No se pudo escuchar el audio.');
      };
      recognition.onend = () => { if (!failed) void finishVoice(text); };
      stopVoice.current = () => recognition.stop();
      try { recognition.start(); } catch { if (id === runId.current) latest.current.onError('No se pudo iniciar el micrófono.'); }
    };

    const startReceipt = async () => {
      try {
        const photo = await Camera.getPhoto({ quality: 80, resultType: CameraResultType.Base64, source: CameraSource.Prompt });
        if (!photo.base64String) throw new Error('No se pudo leer la imagen.');
        if (id !== runId.current) return;
        setStatus('Analizando factura…');
        const data = await parseReceiptImage(photo.base64String, `image/${photo.format || 'jpeg'}`, latest.current.todayIso);
        if (id !== runId.current) return;
        latest.current.onExtracted(data, matchAccount(data.accountHint, latest.current.accounts));
        setStatus('');
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/cancel/i.test(message)) setStatus('');
        else fail(error, 'No se pudo analizar la factura.');
      }
    };

    if (mode === 'voice') {
      if (Capacitor.isNativePlatform()) void startNative().catch((error) => fail(error, 'No se pudo iniciar el micrófono.'));
      else startWeb();
    } else {
      void startReceipt();
    }

    return () => { runId.current += 1; stopVoice.current?.(); stopVoice.current = null; };
  }, [active, mode]);

  if (!active || !mode || (!status && !transcript)) return null;

  return (
    <div className="mt-3 rounded-xl bg-rose-900/10 px-3 py-2 text-xs text-rose-900 dark:bg-rose-900/20 dark:text-rose-200">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate">{status === 'Escuchando…' ? transcript || status : status || transcript}</span>
        {mode === 'voice' && <button type="button" onClick={() => stopVoice.current?.()} className="shrink-0 font-semibold">Detener</button>}
      </div>
    </div>
  );
}
