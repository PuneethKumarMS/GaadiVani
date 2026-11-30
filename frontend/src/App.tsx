import { useCallback, useEffect, useMemo, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { LANGUAGES } from './types/trip';
import type { ApprovalStatus, AppTab, LanguageCode, ParsedEntry, PersistedState, Receipt, Trip, TripEntry } from './types/trip';
import { MISSING_AMOUNT_PROMPT, parseUtterance } from './utils/voiceParser';
import { computeTotals, createDemoTrip, DEFAULT_DETENTION_RATE, formatHours, formatINR, needsReceipt, netSettlement, uid } from './utils/ledger';
import { speak } from './utils/speech';
import { useVoiceInput } from './hooks/useVoiceInput';
import { Header } from './components/Header';
import { MetricsBar } from './components/MetricsBar';
import { TabBar } from './components/TabBar';
import { VoiceCockpit } from './components/VoiceCockpit';
import type { CockpitPrompt } from './components/VoiceCockpit';
import { ReceiptModal } from './components/ReceiptModal';
import { HisaabSettlement } from './components/HisaabSettlement';
import { FleetOwnerView } from './components/FleetOwnerView';
import { UndoToast } from './components/UndoToast';
import type { UndoState } from './components/UndoToast';

const STORAGE_KEY = 'gaadivani:v1';

const defaultState = (): PersistedState => ({ trip: createDemoTrip(), history: [], language: 'hinglish', whisperBoost: false, voiceOn: true });

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as PersistedState;
      const withRate = (t: Trip) => ({ ...t, detentionRate: t.detentionRate ?? DEFAULT_DETENTION_RATE });
      return { ...defaultState(), ...saved, trip: withRate(saved.trip), history: (saved.history ?? []).map(withRate) };
    }
  } catch {
    /* corrupted storage: start fresh */
  }
  return defaultState();
}

const describe = (e: Pick<TripEntry, 'category' | 'amount' | 'hours'>) =>
  e.category === 'Detention' ? `Detention ${e.hours} ghante` : `${e.category.split('/')[0]} ${e.amount} rupaye`;

export default function App() {
  const [state, setState] = useState<PersistedState>(loadState);
  const [tab, setTab] = useState<AppTab>('cockpit');
  const [prompt, setPrompt] = useState<CockpitPrompt | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [undo, setUndo] = useState<(UndoState & { prev: { trip: Trip; history: Trip[] } }) | null>(null);
  const [receiptQueue, setReceiptQueue] = useState<string[]>([]);
  const [freshIds, setFreshIds] = useState<string[]>([]);
  const [pressAt, setPressAt] = useState(0);

  const { trip, history, language, whisperBoost, voiceOn } = state;
  const totals = useMemo(() => computeTotals(trip), [trip]);
  const speechLang = LANGUAGES.find((l) => l.code === language)?.speechLang ?? 'hi-IN';

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(state)), [state]);

  const say = useCallback((text: string) => speak(text, voiceOn), [voiceOn]);
  const setTrip = (next: Trip) => setState((s) => ({ ...s, trip: next }));

  const commit = (next: Trip, message: string, spoken: string, nextHistory?: Trip[]) => {
    setUndo({ id: uid(), message, prev: { trip, history } });
    setState((s) => ({ ...s, trip: next, history: nextHistory ?? s.history }));
    say(spoken);
  };

  const archived = () => (trip.entries.length ? [{ ...trip, closedAt: new Date().toISOString() }, ...history] : history);

  const closeTrip = () => {
    const next: Trip = {
      ...createDemoTrip(), vehicle: trip.vehicle, origin: trip.destination, destination: trip.origin,
      cashAdvance: 0, detentionRate: trip.detentionRate, startedAt: new Date().toISOString(), entries: [],
    };
    commit(next, `Trip ${trip.origin} → ${trip.destination} saved to history`, 'Trip history mein save ho gayi. Nayi trip ke liye advance bolein.', archived());
    setReceiptQueue([]);
    setPrompt({ tone: 'info', text: `New trip ready: ${next.origin} → ${next.destination}. Say "${next.origin} se ${next.destination} trip shuru karo, advance 15,000 mila hai" to set the advance.` });
  };

  const queueReceipts = (entries: TripEntry[]) => {
    const ids = entries.filter(needsReceipt).map((e) => e.id);
    if (ids.length) setReceiptQueue((q) => [...q, ...ids.filter((id) => !q.includes(id))]);
  };

  const addEntries = (parsed: ParsedEntry[], transcript: string) => {
    const now = new Date().toISOString();
    const created: TripEntry[] = parsed.map((p) => ({ ...p, id: uid(), transcript, createdAt: now, status: 'pending' }));
    const sum = created.reduce((s, e) => s + e.amount, 0);
    commit(
      { ...trip, entries: [...trip.entries, ...created] },
      created.length === 1 ? `Logged ${describe(created[0])}` : `Logged ${created.length} entries · ${formatINR(sum)}`,
      created.length === 1 ? `${describe(created[0])} likh diya.` : `${created.length} entry likh di. Kul ${sum} rupaye.`,
    );
    setFreshIds(created.map((e) => e.id));
    queueReceipts(created);
  };

  const handleEdit = (r: Extract<ReturnType<typeof parseUtterance>, { kind: 'edit' }>) => {
    const list = [...trip.entries].reverse();
    const value = (e: TripEntry) => (e.category === 'Detention' ? e.hours : e.amount);
    const target =
      list.find((e) => (!r.category || e.category === r.category) && value(e) === r.oldValue) ??
      list.find((e) => !r.category || e.category === r.category) ??
      list[0];
    if (!target) {
      setPrompt({ tone: 'warn', text: 'No entry to edit yet.' });
      return;
    }
    const updated: TripEntry = target.category === 'Detention' ? { ...target, hours: r.newValue } : { ...target, amount: r.newValue };
    commit(
      { ...trip, entries: trip.entries.map((e) => (e.id === target.id ? updated : e)) },
      `Updated ${target.category} to ${target.category === 'Detention' ? formatHours(r.newValue) : formatINR(r.newValue)}`,
      `${target.category.split('/')[0]} entry ${r.newValue} kar di.`,
    );
    setFreshIds([target.id]);
    setPrompt({ tone: 'ok', text: `${target.category} at ${target.location} corrected to ${updated.category === 'Detention' ? formatHours(r.newValue) : formatINR(r.newValue)}.` });
    queueReceipts([updated]);
  };

  const deleteEntry = (id?: string) => {
    const target = id ? trip.entries.find((e) => e.id === id) : trip.entries[trip.entries.length - 1];
    if (!target) {
      setPrompt({ tone: 'warn', text: 'Ledger is already empty.' });
      return;
    }
    const next = { ...trip, entries: trip.entries.filter((e) => e.id !== target.id) };
    commit(next, `Deleted ${describe(target)}`, `Entry hata di. Bacha cash ${computeTotals(next).remaining} rupaye.`);
    setReceiptQueue((q) => q.filter((x) => x !== target.id));
  };

  const handleUtterance = (text: string) => {
    setLastTranscript(text);
    const lastLoc = trip.entries[trip.entries.length - 1]?.location ?? 'On Route';
    const r = parseUtterance(text, lastLoc);
    setPrompt(null);
    switch (r.kind) {
      case 'entries':
        addEntries(r.entries, text);
        if (r.missing.length) {
          setPrompt({ tone: 'warn', text: `Amount missing for ${r.missing.join(', ')}. ${MISSING_AMOUNT_PROMPT}` });
        }
        break;
      case 'missing':
        setPrompt({ tone: 'warn', text: `${r.missing.join(', ')} heard but no amount. ${MISSING_AMOUNT_PROMPT}` });
        say(MISSING_AMOUNT_PROMPT);
        break;
      case 'edit':
        handleEdit(r);
        break;
      case 'delete':
        deleteEntry();
        break;
      case 'startTrip':
        commit(
          {
            ...createDemoTrip(), vehicle: r.vehicle ?? trip.vehicle, origin: r.origin, destination: r.destination,
            cashAdvance: r.cashAdvance, detentionRate: trip.detentionRate, startedAt: new Date().toISOString(), entries: [],
          },
          `New trip ${r.origin} → ${r.destination} · advance ${formatINR(r.cashAdvance)}`,
          `${r.origin} se ${r.destination} trip shuru. Advance ${r.cashAdvance} rupaye.`,
          archived(),
        );
        setReceiptQueue([]);
        setPrompt({ tone: 'ok', text: `New trip started: ${r.origin} → ${r.destination}, advance ${formatINR(r.cashAdvance)}.` });
        break;
      case 'finishTrip': {
        const net = netSettlement(trip);
        setTab('hisaab');
        say(`Hisaab tayyar. ${net.driverOwes ? 'Driver owner ko' : 'Owner driver ko'} ${net.amount} rupaye dega.`);
        break;
      }
      default:
        setPrompt({ tone: 'info', text: 'Could not understand. Try: "Toll pe 450 rupaye diye".' });
        say('Samajh nahi aaya. Phir se bolein.');
    }
  };

  const voice = useVoiceInput({
    lang: speechLang,
    useWhisper: whisperBoost,
    onResult: handleUtterance,
    onError: (msg) => setPrompt({ tone: 'warn', text: msg }),
  });

  const onMicDown = () => {
    if (voice.listening) {
      voice.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    setPressAt(Date.now());
    voice.start();
  };
  const onMicUp = () => {
    if (pressAt && Date.now() - pressAt > 600) voice.stop();
    setPressAt(0);
  };

  const saveReceipt = (id: string, receipt: Receipt, patch: Partial<TripEntry>) => {
    const next = { ...trip, entries: trip.entries.map((e) => (e.id === id ? { ...e, ...patch, receipt } : e)) };
    setReceiptQueue((q) => q.filter((x) => x !== id));
    if (patch.amount !== undefined) {
      commit(next, `Bill & slip saved · amount set to ${formatINR(patch.amount)}`, `Slip se amount ${patch.amount} rupaye kar diya.`);
      setFreshIds([id]);
      return;
    }
    setTrip(next);
    toast.success('Bill attached');
    say('Bill save ho gaya.');
  };

  const setStatus = (ids: string[], status: ApprovalStatus, note?: string) =>
    setTrip({
      ...trip,
      entries: trip.entries.map((e) => (ids.includes(e.id) ? { ...e, status, ownerNote: status === 'flagged' ? note : undefined } : e)),
    });

  const resetDemo = () => {
    setState((s) => ({ ...s, trip: createDemoTrip(), history: [] }));
    setReceiptQueue([]);
    setUndo(null);
    setPrompt({ tone: 'info', text: 'Demo trip restored: KA-09-AB-1234, Mysuru → Bhiwandi, ₹15,000 advance.' });
    setLastTranscript('');
    setTab('cockpit');
  };

  const readback = () =>
    speak(
      `Kul kharcha ${totals.spent} rupaye. Bacha cash ${totals.remaining} rupaye. Detention ${totals.detentionHours} ghante.`,
      true,
    );

  const expireUndo = useCallback(() => setUndo(null), []);
  const receiptEntry = trip.entries.find((e) => e.id === receiptQueue[0]);

  return (
    <div className="min-h-screen bg-zinc-200">
      <div className={`max-w-3xl mx-auto min-h-screen bg-zinc-50 md:border-x-2 md:border-zinc-950 ${tab === 'cockpit' ? 'pb-60' : 'pb-10'}`}>
        <Header trip={trip} whisperBoost={whisperBoost} voiceOn={voiceOn} onReset={resetDemo}
            onToggleWhisper={() => setState((s) => ({ ...s, whisperBoost: !s.whisperBoost }))}
          onToggleVoice={() => setState((s) => ({ ...s, voiceOn: !s.voiceOn }))} />
        <MetricsBar cashAdvance={trip.cashAdvance} totals={totals} entryCount={trip.entries.length} />
        <TabBar tab={tab} onTab={setTab} />
        {tab === 'cockpit' && (
          <VoiceCockpit trip={trip} language={language} listening={voice.listening} interim={voice.interim}
            lastTranscript={lastTranscript} prompt={prompt} freshIds={freshIds}
            onLanguage={(l: LanguageCode) => setState((s) => ({ ...s, language: l }))}
            onUtterance={handleUtterance} onMicDown={onMicDown} onMicUp={onMicUp}
            onAttach={(id) => setReceiptQueue((q) => [id, ...q.filter((x) => x !== id)])}
            onDelete={deleteEntry} onReadback={readback} />
        )}
        {tab === 'hisaab' && (
          <HisaabSettlement trip={trip} history={history} onCloseTrip={closeTrip}
            onRate={(rate) => setTrip({ ...trip, detentionRate: rate })} />
        )}
        {tab === 'owner' && <FleetOwnerView trip={trip} history={history} onStatus={setStatus} />}
      </div>
      {undo && (
        <UndoToast undo={undo} position={receiptEntry ? 'top' : tab === 'cockpit' ? 'raised' : 'bottom'} onExpire={expireUndo}
          onUndo={() => { setState((s) => ({ ...s, ...undo.prev })); setUndo(null); say('Undo ho gaya.'); }} />
      )}
      {receiptEntry && (
        <ReceiptModal entry={receiptEntry} queueLeft={receiptQueue.length - 1} onSave={saveReceipt}
          onClose={() => setReceiptQueue((q) => q.slice(1))} />
      )}
      <Toaster position="top-center" richColors />
    </div>
  );
}
