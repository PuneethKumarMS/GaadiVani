import { Cloud, CloudOff, RotateCcw, Truck, Volume2, VolumeX } from 'lucide-react';
import type { Trip } from '../types/trip';
import { WHISPER_KEY } from '../utils/speech';

interface Props {
  trip: Trip;
  whisperBoost: boolean;
  voiceOn: boolean;
  onToggleWhisper: () => void;
  onToggleVoice: () => void;
  onReset: () => void;
}

export const Header = ({ trip, whisperBoost, voiceOn, onToggleWhisper, onToggleVoice, onReset }: Props) => {
  const keySet = Boolean(WHISPER_KEY);
  return (
    <header className="bg-zinc-950 text-white border-b-4 border-amber-500 px-4 py-3" data-testid="app-header">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 shrink-0 rounded-lg bg-amber-500 text-zinc-950 grid place-items-center border-2 border-white">
            <Truck size={22} strokeWidth={2.6} />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-black uppercase tracking-tight text-xl leading-none" data-testid="app-title">GaadiVani</h1>
            <p className="text-[11px] sm:text-xs text-zinc-300 font-mono truncate" data-testid="active-trip-info">
              {trip.vehicle} · {trip.origin} → {trip.destination}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={onToggleVoice} data-testid="voice-readback-toggle" aria-label="Toggle voice readback"
            className="w-10 h-10 grid place-items-center rounded-lg border-2 border-zinc-700 hover:border-amber-400 transition-colors">
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} className="text-zinc-500" />}
          </button>
          <button onClick={onReset} data-testid="reset-demo-btn"
            className="h-10 px-3 flex items-center gap-1.5 rounded-lg bg-white text-zinc-950 font-bold text-xs uppercase border-2 border-white hover:bg-amber-400 transition-colors">
            <RotateCcw size={14} strokeWidth={3} /> Reset Demo
          </button>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button onClick={onToggleWhisper} role="switch" aria-checked={whisperBoost} data-testid="whisper-boost-toggle"
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
          <span className={`relative w-9 h-5 rounded-full border-2 transition-colors ${whisperBoost ? 'bg-amber-500 border-amber-500' : 'bg-zinc-800 border-zinc-600'}`}>
            <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${whisperBoost ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
          </span>
          Cloud Whisper Boost
        </button>
        {keySet ? (
          <span data-testid="whisper-status-badge" className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
            <Cloud size={12} /> {whisperBoost ? 'Cloud Whisper active' : 'Key found — boost off, offline engine'}
          </span>
        ) : (
          <span data-testid="whisper-status-badge" className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-200 border border-zinc-600">
            <CloudOff size={12} /> Key not set — using built-in offline voice engine
          </span>
        )}
      </div>
    </header>
  );
};
