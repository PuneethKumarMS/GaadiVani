import { useState } from 'react';
import { AlertOctagon, Check, CheckCheck, Flag, ImageOff, MapPin, X } from 'lucide-react';
import type { ApprovalStatus, Trip, TripEntry } from '../types/trip';
import { computeTotals, formatHours, formatINR, needsReceipt } from '../utils/ledger';
import { CATEGORY_STYLE } from './LedgerCard';
import { TripHistory } from './TripHistory';

interface Props {
  trip: Trip;
  history: Trip[];
  onStatus: (ids: string[], status: ApprovalStatus, note?: string) => void;
}

type Filter = 'all' | ApprovalStatus;

const STATUS_STYLE: Record<ApprovalStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-600',
  approved: 'bg-emerald-100 text-emerald-900 border-emerald-700',
  flagged: 'bg-red-100 text-red-900 border-red-600',
};

const FLAG_REASONS = ['Bill missing', 'Bill not clear', 'Amount too high', 'Wrong location', 'Not a trip expense'];

const FlagEditor = ({ initial, onSubmit, onCancel }: { initial: string; onSubmit: (note: string) => void; onCancel: () => void }) => {
  const [note, setNote] = useState(initial);
  return (
    <div className="mt-3 rounded-lg border-2 border-red-600 bg-red-50 p-2.5" data-testid="flag-editor">
      <p className="text-[11px] font-bold uppercase tracking-wider text-red-800">Reason for driver</p>
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {FLAG_REASONS.map((r) => (
          <button key={r} onClick={() => setNote(r)} data-testid={`flag-reason-${r.toLowerCase().replace(/\s+/g, '-')}`}
            className={`h-8 px-2.5 rounded-full border-2 text-xs font-bold transition-colors ${note === r ? 'bg-red-600 border-red-600 text-white' : 'bg-white border-red-600 text-red-700 hover:bg-red-100'}`}>
            {r}
          </button>
        ))}
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What should the driver fix?" data-testid="flag-note-input"
        className="mt-2 w-full rounded-md border-2 border-zinc-950 px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-4 focus:ring-red-200" />
      <div className="grid grid-cols-2 gap-2 mt-2">
        <button onClick={onCancel} data-testid="flag-cancel-btn" className="h-10 rounded-lg border-2 border-zinc-950 bg-white text-sm font-bold">Cancel</button>
        <button onClick={() => onSubmit(note.trim())} disabled={!note.trim()} data-testid="flag-submit-btn"
          className="h-10 rounded-lg border-2 border-red-700 bg-red-600 text-white text-sm font-bold disabled:opacity-40">Flag entry</button>
      </div>
    </div>
  );
};

const AuditRow = ({ e, onStatus, onView }: { e: TripEntry; onStatus: Props['onStatus']; onView: (url: string) => void }) => {
  const [editing, setEditing] = useState(false);
  return (
  <div className="bg-white rounded-xl border-2 border-zinc-950 p-3" data-testid={`owner-entry-${e.id}`}>
    <div className="flex items-start gap-3">
      {e.receipt ? (
        <button onClick={() => onView(e.receipt!.url)} data-testid="owner-receipt-thumb" className="w-14 h-14 shrink-0 rounded-md border-2 border-zinc-950 overflow-hidden">
          <img src={e.receipt.url} alt="bill" className="w-full h-full object-cover" />
        </button>
      ) : (
        <div className={`w-14 h-14 shrink-0 rounded-md border-2 grid place-items-center ${needsReceipt(e) ? 'border-red-600 text-red-600 bg-red-50' : 'border-zinc-300 text-zinc-400'}`}>
          <ImageOff size={20} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${CATEGORY_STYLE[e.category]}`}>{e.category}</span>
          <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded border ${STATUS_STYLE[e.status]}`} data-testid="owner-entry-status">{e.status}</span>
        </div>
        <p className="text-sm font-semibold mt-1 flex items-center gap-1 truncate"><MapPin size={13} />{e.location}</p>
        {needsReceipt(e) && <p className="text-xs font-bold text-red-700 flex items-center gap-1 mt-0.5"><AlertOctagon size={12} /> Bill missing above ₹1,000</p>}
        {e.fuel?.litres && <p className="text-xs font-semibold text-zinc-600 mt-0.5" data-testid="owner-fuel-reading">Slip: {e.fuel.litres} L @ {formatINR(e.fuel.rate ?? 0)}</p>}
        {e.status === 'flagged' && e.ownerNote && <p className="text-xs font-bold text-red-800 mt-1" data-testid="owner-entry-note">Note: {e.ownerNote}</p>}
      </div>
      <p className="font-mono font-extrabold text-xl">{e.category === 'Detention' ? formatHours(e.hours) : formatINR(e.amount)}</p>
    </div>
    {editing ? (
      <FlagEditor initial={e.ownerNote ?? ''} onCancel={() => setEditing(false)}
        onSubmit={(note) => { onStatus([e.id], 'flagged', note); setEditing(false); }} />
    ) : (
    <div className="grid grid-cols-2 gap-2 mt-3">
      <button onClick={() => onStatus([e.id], 'approved')} data-testid="owner-approve-btn" disabled={e.status === 'approved'}
        className="h-11 rounded-lg border-2 border-emerald-700 bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 hover:bg-emerald-700 transition-colors">
        <Check size={16} /> Approve
      </button>
      <button onClick={() => setEditing(true)} data-testid="owner-flag-btn"
        className="h-11 rounded-lg border-2 border-red-600 text-red-700 bg-white font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-red-50 transition-colors">
        <Flag size={16} /> {e.status === 'flagged' ? 'Edit flag' : 'Flag'}
      </button>
    </div>
    )}
  </div>
  );
};

export const FleetOwnerView = ({ trip, history, onStatus }: Props) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [viewing, setViewing] = useState<string | null>(null);
  const totals = computeTotals(trip);
  const count = (s: ApprovalStatus) => trip.entries.filter((e) => e.status === s).length;
  const approvedAmount = trip.entries.filter((e) => e.status === 'approved').reduce((s, e) => s + e.amount, 0);
  const shown = trip.entries.filter((e) => filter === 'all' || e.status === filter);
  const bulkIds = trip.entries.filter((e) => e.status === 'pending' && !needsReceipt(e)).map((e) => e.id);

  return (
    <div className="px-3.5 py-4 space-y-4" data-testid="fleet-owner-view">
      <div className="bg-zinc-950 text-white rounded-2xl border-4 border-zinc-950 p-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">Transporter Audit</p>
        <h2 className="font-display font-black text-xl mt-0.5">{trip.vehicle} · {trip.origin} → {trip.destination}</h2>
        <div className="grid grid-cols-3 gap-2 mt-3 text-center">
          {(['pending', 'approved', 'flagged'] as ApprovalStatus[]).map((s) => (
            <div key={s} className="rounded-lg bg-zinc-800 py-2" data-testid={`owner-count-${s}`}>
              <p className="font-mono font-extrabold text-2xl">{count(s)}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{s}</p>
            </div>
          ))}
        </div>
        <p className="text-sm font-semibold mt-3 font-mono" data-testid="owner-approved-amount">
          Approved {formatINR(approvedAmount)} of {formatINR(totals.spent)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'pending', 'approved', 'flagged'] as Filter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)} data-testid={`owner-filter-${f}`}
            className={`shrink-0 h-10 px-4 rounded-full border-2 border-zinc-950 text-sm font-bold capitalize transition-colors ${filter === f ? 'bg-zinc-950 text-amber-400' : 'bg-white hover:bg-amber-100'}`}>
            {f}
          </button>
        ))}
        <button onClick={() => onStatus(bulkIds, 'approved')} disabled={!bulkIds.length} data-testid="owner-bulk-approve-btn"
          className="shrink-0 sm:ml-auto h-10 px-4 rounded-full border-2 border-emerald-700 bg-emerald-600 text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-40">
          <CheckCheck size={16} /> Approve all ({bulkIds.length})
        </button>
      </div>

      <div className="space-y-2.5" data-testid="owner-entry-list">
        {shown.map((e) => <AuditRow key={e.id} e={e} onStatus={onStatus} onView={setViewing} />)}
        {!shown.length && <p className="text-sm font-semibold text-zinc-500 text-center py-6">Nothing here.</p>}
      </div>

      <TripHistory history={history} />

      {viewing && (
        <div className="fixed inset-0 z-[70] bg-zinc-950/85 grid place-items-center p-4" onClick={() => setViewing(null)} data-testid="owner-receipt-viewer">
          <button className="absolute top-4 right-4 w-11 h-11 grid place-items-center rounded-full bg-white" aria-label="Close" data-testid="owner-receipt-viewer-close"><X /></button>
          <img src={viewing} alt="Bill" className="max-h-[85vh] max-w-full rounded-lg border-4 border-white" />
        </div>
      )}
    </div>
  );
};
