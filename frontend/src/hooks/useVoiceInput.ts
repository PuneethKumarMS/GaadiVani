import { useRef, useState } from 'react';
import { getRecognitionCtor, transcribeWithWhisper, WHISPER_KEY } from '../utils/speech';

interface Options {
  lang: string;
  useWhisper: boolean;
  onResult: (text: string) => void;
  onError: (msg: string) => void;
}

export function useVoiceInput(opts: Options) {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const recRef = useRef<any>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const supported = Boolean(getRecognitionCtor()) || Boolean(WHISPER_KEY);

  const startWhisper = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => chunks.push(e.data);
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setListening(false);
      setInterim('Transcribing with Cloud Whisper…');
      try {
        const text = await transcribeWithWhisper(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }), optsRef.current.lang);
        if (text.trim()) optsRef.current.onResult(text.trim());
      } catch {
        optsRef.current.onError('Cloud Whisper failed. Turn off the boost to use the offline engine.');
      }
      setInterim('');
    };
    mr.start();
    mediaRef.current = mr;
    setListening(true);
    setTimeout(() => mr.state === 'recording' && mr.stop(), 12000);
  };

  const start = async () => {
    if (listening) return;
    if (optsRef.current.useWhisper && WHISPER_KEY) {
      try { await startWhisper(); } catch { optsRef.current.onError('Microphone permission denied.'); }
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      optsRef.current.onError('Voice input is not supported in this browser. Use the test chips or type below.');
      return;
    }
    const rec = new Ctor();
    rec.lang = optsRef.current.lang;
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = (e: any) => {
      let partial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + ' ';
        else partial += r[0].transcript;
      }
      setInterim(finalText + partial);
    };
    rec.onerror = (e: any) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') optsRef.current.onError(`Mic error: ${e.error}`);
    };
    rec.onend = () => {
      setListening(false);
      setInterim('');
      if (finalText.trim()) optsRef.current.onResult(finalText.trim());
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      optsRef.current.onError('Could not start the microphone.');
    }
  };

  const stop = () => {
    recRef.current?.stop();
    if (mediaRef.current?.state === 'recording') mediaRef.current.stop();
  };

  return { listening, interim, supported, start, stop };
}
