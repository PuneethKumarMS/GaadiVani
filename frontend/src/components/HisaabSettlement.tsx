import { Archive, Copy, Hourglass, MessageCircle, Scale } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES } from '../types/trip';
import type { Trip } from '../types/trip';
import { buildWhatsAppText, computeTotals, formatHours, formatINR, netSettlement } from '../utils/ledger';
import { CATEGORY_STYLE } from './LedgerCard';
import { TripHistory } from './TripHistory';

interface Props {
  trip: Trip;
  history: Trip[];
  onRate: (rate: number) => void;
  onCloseTrip: () => void;
}

const DetentionClaim = ({ trip, onRate }: Pick<Props, 'trip' | 'onRate'>) => {
  const t = computeTotals(trip);
  return (
    <div className="bg-violet-700 text-white rounded-xl border-2 border-zinc-950 p-4 shadow-[3px_3px_0_#09090b]" data-testid="detention-claim">
      <p className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5"><Hourglass size={14} /> Detention Claim (from consignee)</p>
      <div className="mt-2 flex items-end justify-between gap-3 flex-wrap">
        <label className="text-sm font-semibold">
          Rate per hour
          <span className="mt-1 flex items-center bg-white text-zinc-950 rounded-lg border-2 border-zinc-950 h-11 px-2 w-32">
            <span className="font-mono font-bold">₹</span>
            <input type="number" min={0} inputMode="numeric" value={trip.detentionRate ?? 0} data-testid="detention-rate-input"
              onChange={(e) => onRate(Math.max(0, Number(e.target.value) || 0))}
              className="w-full font-mono font-bold text-lg bg-transparent focus:outline-none pl-1" />
          </span>
        </label>
        <div className="text-right">
          <p className="text-xs font-semibold opacity-80 font-mono">{formatHours(t.detentionHours)} × {formatINR(trip.detentionRate ?? 0)}</p>
          <p className="font-mono font-extrabold text-3xl" data-testid="detention-claim-amount">{formatINR(t.detentionClaim)}</p>
        </div>
      </div>
    </div>
  );
};

export const HisaabSettlement = ({ trip, history, onRate, onCloseTrip }: Props) => {
  const totals = computeTotals(trip);
  const net = netSettlement(trip);
  const text = buildWhatsAppText(trip);
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Hisaab copied');
    } catch {
      toast.error('Copy not allowed in this browser');
    }
  };

  return (
    <div className="px-3.5 py-4 space-y-4" data-testid="hisaab-settlement">
      <div className={`rounded-2xl border-4 border-zinc-950 p-5 shadow-[5px_5px_0_#09090b] ${net.driverOwes ? 'bg-amber-400' : 'bg-emerald-600 text-white'}`}>
        <p className="text-xs font-bold uppercase tracking-widest flex items-center gap-1.5"><Scale size={14} /> Final Settlement</p>
        <p className="font-display font-black text-2xl sm:text-3xl mt-1" data-testid="settlement-label">{net.label}</p>
        <p className="font-mono font-extrabold text-4xl sm:text-5xl tracking-tight mt-1" data-testid="settlement-amount">{formatINR(net.amount)}</p>
        <p className="text-sm font-semibold mt-2 opacity-90 font-mono">
          {formatINR(trip.cashAdvance)} advance − {formatINR(totals.spent)} spent
        </p>
      </div>

      <DetentionClaim trip={trip} onRate={onRate} />

      <div className="bg-white rounded-xl border-2 border-zinc-950 overflow-hidden" data-testid="category-breakdown">
        <h2 className="px-4 py-2.5 bg-zinc-950 text-white font-display font-black uppercase text-base md:text-lg">Category Breakdown</h2>
        {CATEGORIES.filter((c) => totals.byCategory[c] > 0).map((c) => (
          <div key={c} className="flex items-center justify-between px-4 py-2.5 border-t-2 border-zinc-100" data-testid={`breakdown-${c}`}>
            <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded ${CATEGORY_STYLE[c]}`}>{c}</span>
            <span className="font-mono font-bold text-lg">{c === 'Detention' ? formatHours(totals.byCategory[c]) : formatINR(totals.byCategory[c])}</span>
          </div>
        ))}
        <div className="flex items-center justify-between px-4 py-3 border-t-4 border-zinc-950 bg-amber-50">
          <span className="font-black uppercase text-sm">Total Spent</span>
          <span className="font-mono font-extrabold text-xl" data-testid="hisaab-total-spent">{formatINR(totals.spent)}</span>
        </div>
      </div>

      <div className="bg-white rounded-xl border-2 border-zinc-950 p-4" data-testid="itemized-ledger">
        <h2 className="font-display font-black uppercase text-base md:text-lg mb-2">Itemized Ledger</h2>
        <ol className="space-y-1.5">
          {trip.entries.map((e, i) => (
            <li key={e.id} className="flex justify-between gap-3 text-sm font-medium border-b border-zinc-100 pb-1.5">
              <span className="min-w-0 truncate"><span className="font-mono text-zinc-500 mr-1">{i + 1}.</span>{e.category} · {e.location}</span>
              <span className="font-mono font-bold shrink-0">{e.category === 'Detention' ? formatHours(e.hours) : formatINR(e.amount)}</span>
            </li>
          ))}
          {!trip.entries.length && <li className="text-sm text-zinc-500">No entries yet.</li>}
        </ol>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <a href={waUrl} target="_blank" rel="noreferrer" data-testid="share-whatsapp-btn"
          className="h-16 rounded-xl bg-[#25D366] text-zinc-950 font-black text-sm sm:text-base uppercase tracking-wide px-2 text-center border-4 border-zinc-950 shadow-[0_5px_0_#09090b] active:translate-y-1 active:shadow-none flex items-center justify-center gap-2 transition-transform">
          <MessageCircle size={22} strokeWidth={2.6} /> Share Hisaab on WhatsApp
        </a>
        <button onClick={copy} data-testid="copy-hisaab-btn" aria-label="Copy hisaab"
          className="w-16 h-16 grid place-items-center rounded-xl bg-white border-4 border-zinc-950 hover:bg-zinc-100 transition-colors">
          <Copy size={22} />
        </button>
      </div>

      <button onClick={onCloseTrip} disabled={!trip.entries.length} data-testid="close-trip-btn"
        className="w-full h-14 rounded-xl bg-zinc-950 text-amber-400 font-black uppercase tracking-wide border-4 border-zinc-950 flex items-center justify-center gap-2 disabled:opacity-40 hover:bg-zinc-800 transition-colors">
        <Archive size={20} /> Close Trip & Save to History
      </button>

      <TripHistory history={history} />
    </div>
  );
};
