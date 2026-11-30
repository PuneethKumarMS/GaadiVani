export const WHISPER_KEY: string | undefined = import.meta.env.VITE_OPTIONAL_WHISPER_API_KEY || undefined;

export function speak(text: string, enabled = true) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!synth || !enabled) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang === 'hi-IN');
  u.lang = voice?.lang ?? 'en-IN';
  if (voice) u.voice = voice;
  u.rate = 1.08;
  synth.speak(u);
}

export const getRecognitionCtor = () =>
  typeof window === 'undefined' ? undefined : window.SpeechRecognition || window.webkitSpeechRecognition;

export async function transcribeWithWhisper(blob: Blob, lang: string): Promise<string> {
  const fd = new FormData();
  fd.append('file', blob, 'speech.webm');
  fd.append('model', 'whisper-1');
  fd.append('language', lang.slice(0, 2));
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHISPER_KEY}` },
    body: fd,
  });
  if (!res.ok) throw new Error(`Whisper ${res.status}`);
  const json = (await res.json()) as { text?: string };
  return json.text ?? '';
}
