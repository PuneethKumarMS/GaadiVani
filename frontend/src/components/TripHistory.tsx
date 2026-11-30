import { useState } from 'react';
import { ChevronDown, History, MessageCircle, Truck } from 'lucide-react';
import type { Trip } from '../types/trip';
import { buildWhatsAppText, computeTotals, formatHours, formatINR, netSettlement } from '../utils/ledger';

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

const HistoryCard = ({ trip }: { trip: Trip }) => {
  const [open, setOpen] = useState(false);
  const t = computeTotals(trip);
  const net = netSettlement(trip);
  return (
    <div className="bg-white rounded-xl border-2 border-zinc-950 overflow-hidden" data-testid={`history-trip-${trip.id}`}>
      <button onClick={() => setOpen(!open)} className="w-full text-left p-3 flex items-start gap-3 hover:bg-amber-50 transition-colors" data-testid="history-trip-toggle">
        <div className="flex-1 min-w-0">
          <p className="font-display font-black text-base truncate">{trip.origin} → {trip.destination}</p>
          <p className="text-xs font-semibold text-zinc-600 font-mono">{trip.vehicle} · {fmtDate(trip.startedAt)} – {fmtDate(trip.closedAt)}</p>
          <p className={`text-xs font-bold mt-1 ${net.driverOwes ? 'text-amber-800' : 'text-emerald-700'}`} data-testid="history-trip-net">
            {net.label}: {formatINR(net.amount)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono font-extrabold text-lg" data-testid="history-trip-spent">{formatINR(t.spent)}</p>
          <p className="text-[10px] font-bold uppercase text-zinc-500">{trip.entries.length} entries</p>
        </div>
        <ChevronDown size={18} className={`mt-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t-2 border-zinc-950 p-3 space-y-1.5" data-testid="history-trip-details">
          <p className="text-xs font-semibold font-mono">Advance {formatINR(trip.cashAdvance)} · Detention {formatHours(t.detentionHours)} ({formatINR(t.detentionClaim)} claim)</p>
          {trip.entries.map((e, i) => (
            <div key={e.id} className="flex justify-between gap-3 text-sm border-b border-zinc-100 pb-1">
              <span className="truncate"><span className="font-mono text-zinc-500 mr-1">{i + 1}.</span>{e.category} · {e.location}</span>
              <span className="font-mono font-bold shrink-0">{e.category === 'Detention' ? formatHours(e.hours) : formatINR(e.amount)}</span>
            </div>
          ))}
          <a href={`https://wa.me/?text=${encodeURIComponent(buildWhatsAppText(trip))}`} target="_blank" rel="noreferrer" data-testid="history-share-whatsapp-btn"
            className="mt-2 h-11 rounded-lg bg-[#25D366] border-2 border-zinc-950 font-black text-xs uppercase flex items-center justify-center gap-1.5">
            <MessageCircle size={16} /> Share this hisaab
          </a>
        </div>
      )}
    </div>
  );
};

export const TripHistory = ({ history }: { history: Trip[] }) => {
  const [vehicle, setVehicle] = useState('all');
  const vehicles = Array.from(new Set(history.map((t) => t.vehicle)));
  const active = vehicles.includes(vehicle) ? vehicle : 'all';
  const shown = history.filter((t) => active === 'all' || t.vehicle === active);
  const spentAll = shown.reduce((s, t) => s + computeTotals(t).spent, 0);
  return (
    <section className="space-y-2.5" data-testid="trip-history">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-black uppercase text-base md:text-lg flex items-center gap-1.5"><History size={18} /> Past Trips</h2>
        {shown.length > 0 && <span className="text-xs font-bold font-mono" data-testid="history-total-spent">{shown.length} trips · {formatINR(spentAll)}</span>}
      </div>
      {vehicles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {['all', ...vehicles].map((v) => (
            <button key={v} onClick={() => setVehicle(v)} data-testid={`history-vehicle-${v}`}
              className={`h-9 px-3 rounded-full border-2 border-zinc-950 text-xs font-bold flex items-center gap-1 transition-colors ${active === v ? 'bg-zinc-950 text-amber-400' : 'bg-white hover:bg-amber-100'}`}>
              {v !== 'all' && <Truck size={12} />}{v === 'all' ? 'All vehicles' : v}
            </button>
          ))}
        </div>
      )}
      {shown.map((t) => <HistoryCard key={t.id} trip={t} />)}
      {!history.length && (
        <p className="text-sm font-semibold text-zinc-500 border-2 border-dashed border-zinc-400 rounded-lg p-4 text-center" data-testid="history-empty">
          No finished trips yet. Close a trip from the Hisaab tab to save it here.
        </p>
      )}
    </section>
  );
};
