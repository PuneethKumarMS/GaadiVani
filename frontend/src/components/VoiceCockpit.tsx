import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Mic, MicOff, Send, Sparkles, Speaker } from 'lucide-react';
import { LANGUAGES } from '../types/trip';
import type { LanguageCode, Trip } from '../types/trip';
import { LedgerCard } from './LedgerCard';

export const DEMO_UTTERANCES = [
  'Nelamangala pump pe 2,400 ka diesel dalwaya, Bhiwandi godown pe unloading ke 500 rupaye diye, aur 4 ghante detention hua',
  'Hubballi kaanta pe 350 rupaye weighbridge aur 800 tyre puncture ke diye',
  'Pichla diesel entry 2,400 nahi 2,600 tha',
  'Trip khatam, final hisaab banao',
];

export interface CockpitPrompt { tone: 'ok' | 'warn' | 'info'; text: string }

interface Props {
  trip: Trip;
  language: LanguageCode;
  listening: boolean;
  interim: string;
  lastTranscript: string;
  prompt: CockpitPrompt | null;
  freshIds: string[];
  onLanguage: (l: LanguageCode) => void;
  onUtterance: (text: string) => void;
  onMicDown: () => void;
  onMicUp: () => void;
  onAttach: (id: string) => void;
  onDelete: (id: string) => void;
  onReadback: () => void;
}

const PROMPT_STYLE = {
  ok: 'bg-emerald-50 border-emerald-700 text-emerald-900',
  warn: 'bg-red-50 border-red-600 text-red-900',
  info: 'bg-amber-50 border-amber-600 text-amber-950',
};

const Waveform = ({ active, side }: { active: boolean; side: string }) => (
  <div className="flex items-center gap-[3px] h-12" aria-hidden data-testid={`waveform-${side}`}>
    {Array.from({ length: 9 }).map((_, i) => (
      <span key={i} className={`gv-bar ${active ? 'gv-bar-active' : ''}`} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />
    ))}
  </div>
);

export const VoiceCockpit = (p: Props) => {
  const [typed, setTyped] = useState('');
  const entries = [...p.trip.entries].reverse();
  const PromptIcon = p.prompt?.tone === 'warn' ? AlertTriangle : p.prompt?.tone === 'ok' ? CheckCircle2 : Info;

  const submitTyped = () => {
    if (!typed.trim()) return;
    p.onUtterance(typed.trim());
    setTyped('');
  };

  return (
    <div data-testid="voice-cockpit">
      <section className="px-3.5 pt-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="radiogroup" aria-label="Speech language">
          {LANGUAGES.map((l) => (
            <button key={l.code} onClick={() => p.onLanguage(l.code)} role="radio" aria-checked={p.language === l.code}
              data-testid={`language-pill-${l.code}`}
              className={`shrink-0 h-10 px-4 rounded-full border-2 border-zinc-950 text-sm font-bold transition-colors ${p.language === l.code ? 'bg-zinc-950 text-amber-400' : 'bg-white text-zinc-900 hover:bg-amber-100'}`}>
              {l.label}{l.native !== l.label && <span className="ml-1 font-medium opacity-70">{l.native}</span>}
            </button>
          ))}
        </div>

        {p.prompt && (
          <div className={`gv-rise mt-3 flex gap-2 items-start rounded-lg border-2 px-3 py-2.5 ${PROMPT_STYLE[p.prompt.tone]}`} data-testid="cockpit-prompt" role="status">
            <PromptIcon size={18} className="shrink-0 mt-0.5" />
            <p className="text-sm font-semibold leading-snug">{p.prompt.text}</p>
          </div>
        )}
        {p.lastTranscript && (
          <p className="mt-2 text-sm italic font-semibold text-zinc-600" data-testid="last-transcript">“{p.lastTranscript}”</p>
        )}

        <div className="mt-3 flex gap-2">
          <input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submitTyped()}
            placeholder="No mic? Type what you'd say…" data-testid="typed-utterance-input"
            className="flex-1 h-12 rounded-lg border-2 border-zinc-950 px-3 text-base font-medium bg-white focus:outline-none focus:ring-4 focus:ring-amber-300" />
          <button onClick={submitTyped} data-testid="typed-utterance-submit" aria-label="Log typed entry"
            className="w-12 h-12 grid place-items-center rounded-lg bg-zinc-950 text-amber-400 border-2 border-zinc-950 hover:bg-zinc-800 transition-colors">
            <Send size={18} />
          </button>
        </div>
      </section>

      <section className="px-3.5 pt-5 pb-6">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-display font-black uppercase text-base md:text-lg tracking-tight">Live Ledger</h2>
          <button onClick={p.onReadback} data-testid="readback-btn"
            className="h-9 px-3 rounded-md border-2 border-zinc-950 text-xs font-bold uppercase flex items-center gap-1.5 bg-white hover:bg-amber-100 transition-colors">
            <Speaker size={14} /> Read back
          </button>
        </div>
        <div className="space-y-2.5" data-testid="ledger-list">
          {entries.length === 0 && (
            <p className="text-sm font-semibold text-zinc-500 border-2 border-dashed border-zinc-400 rounded-lg p-4 text-center" data-testid="ledger-empty">
              No entries yet. Tap the mic and speak your first expense.
            </p>
          )}
          {entries.map((e) => (
            <LedgerCard key={e.id} entry={e} fresh={p.freshIds.includes(e.id)} onAttach={p.onAttach} onDelete={p.onDelete} />
          ))}
        </div>
      </section>

      <div className="fixed bottom-0 inset-x-0 z-40">
        <div className="max-w-3xl mx-auto bg-zinc-950 border-t-4 border-amber-500 px-3 pt-2.5 pb-4 shadow-[0_-10px_30px_rgba(0,0,0,0.35)]" data-testid="mic-dock">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 flex items-center gap-1 mb-1.5">
            <Sparkles size={11} /> Test Voice Sample
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
            {DEMO_UTTERANCES.map((u, i) => (
              <button key={u} onClick={() => p.onUtterance(u)} data-testid={`demo-chip-${i + 1}`} title={u}
                className="shrink-0 max-w-[260px] text-left h-11 px-3 rounded-lg bg-zinc-800 text-zinc-100 border-2 border-zinc-700 hover:border-amber-400 hover:bg-zinc-700 transition-colors text-xs font-semibold truncate">
                <span className="text-amber-400 font-mono mr-1">{i + 1}.</span>{u}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4">
            <Waveform active={p.listening} side="left" />
            <button onPointerDown={p.onMicDown} onPointerUp={p.onMicUp} onContextMenu={(e) => e.preventDefault()}
              data-testid="push-to-talk-btn" aria-pressed={p.listening} aria-label={p.listening ? 'Stop listening' : 'Push to talk'}
              className={`select-none touch-none w-24 h-24 sm:w-28 sm:h-28 rounded-full grid place-items-center border-4 transition-transform active:translate-y-1 ${p.listening ? 'bg-red-600 border-white text-white gv-recording' : 'bg-amber-500 border-zinc-950 text-zinc-950 shadow-[0_6px_0_#92400e] hover:bg-amber-400'}`}>
              {p.listening ? <MicOff size={40} strokeWidth={2.6} /> : <Mic size={42} strokeWidth={2.6} />}
            </button>
            <Waveform active={p.listening} side="right" />
          </div>
          <p className="text-center text-xs font-semibold text-zinc-300 mt-2 min-h-[1rem] truncate" data-testid="mic-status">
            {p.listening ? (p.interim || 'Listening… speak now') : 'Hold to talk, or tap once and speak'}
          </p>
        </div>
      </div>
    </div>
  );
};
