import { Camera, CheckCircle2, Clock, Flag, MapPin, Paperclip, Trash2 } from 'lucide-react';
import type { Category, TripEntry } from '../types/trip';
import { formatHours, formatINR, needsReceipt } from '../utils/ledger';

export const CATEGORY_STYLE: Record<Category, string> = {
  Diesel: 'bg-zinc-950 text-amber-400',
  'Loading/Hamali': 'bg-orange-600 text-white',
  'Toll/RTO': 'bg-blue-700 text-white',
  Repair: 'bg-red-600 text-white',
  'Food/Bhatta': 'bg-emerald-700 text-white',
  Detention: 'bg-violet-700 text-white',
  Other: 'bg-zinc-500 text-white',
};

interface Props {
  entry: TripEntry;
  fresh: boolean;
  onAttach: (id: string) => void;
  onDelete: (id: string) => void;
}

export const LedgerCard = ({ entry, fresh, onAttach, onDelete }: Props) => {
  const missingBill = needsReceipt(entry);
  const time = new Date(entry.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  return (
    <article data-testid={`ledger-entry-${entry.id}`}
      className={`gv-rise bg-white rounded-xl border-2 border-zinc-950 shadow-[3px_3px_0_#09090b] p-3 flex gap-3 items-start ${fresh ? 'ring-4 ring-amber-400' : ''}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${CATEGORY_STYLE[entry.category]}`} data-testid="entry-category">
            {entry.category}
          </span>
          {entry.label !== entry.category && <span className="text-xs font-semibold text-zinc-600">{entry.label}</span>}
          {entry.status === 'approved' && <CheckCircle2 size={16} className="text-emerald-600" aria-label="Approved" />}
          {entry.status === 'flagged' && <Flag size={16} className="text-red-600" aria-label="Flagged" />}
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-zinc-800 truncate" data-testid="entry-location">
          <MapPin size={14} className="shrink-0" /> {entry.location}
        </p>
        <p className="text-[11px] text-zinc-500 font-mono flex items-center gap-1"><Clock size={11} /> {time}
          {entry.fuel?.litres && <span className="ml-1 font-bold text-zinc-700" data-testid="entry-fuel-reading">· {entry.fuel.litres} L @ {formatINR(entry.fuel.rate ?? 0)}</span>}
        </p>
        {entry.status === 'flagged' && entry.ownerNote && (
          <p className="mt-1.5 text-xs font-bold text-red-800 bg-red-50 border-2 border-red-600 rounded-md px-2 py-1 flex items-start gap-1" data-testid="entry-owner-note">
            <Flag size={12} className="shrink-0 mt-0.5" /> Owner: {entry.ownerNote}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <p className="font-mono font-extrabold text-2xl tracking-tight text-zinc-950" data-testid="entry-amount">
          {entry.category === 'Detention' ? formatHours(entry.hours) : formatINR(entry.amount)}
        </p>
        <div className="flex items-center gap-1.5">
          {entry.receipt ? (
            <button onClick={() => onAttach(entry.id)} data-testid="entry-receipt-attached"
              className="w-10 h-10 rounded-md border-2 border-zinc-950 overflow-hidden" aria-label="View bill">
              <img src={entry.receipt.url} alt="bill" className="w-full h-full object-cover" />
            </button>
          ) : entry.category !== 'Detention' && (
            <button onClick={() => onAttach(entry.id)} data-testid="entry-attach-bill-btn"
              className={`h-10 px-2.5 rounded-md border-2 text-[11px] font-bold uppercase flex items-center gap-1 transition-colors ${missingBill ? 'border-red-600 text-red-700 bg-red-50 hover:bg-red-100' : 'border-zinc-950 hover:bg-amber-100'}`}>
              {missingBill ? <Camera size={14} /> : <Paperclip size={14} />} {missingBill ? 'Bill needed' : 'Bill'}
            </button>
          )}
          <button onClick={() => onDelete(entry.id)} data-testid="entry-delete-btn" aria-label="Delete entry"
            className="w-10 h-10 grid place-items-center rounded-md border-2 border-zinc-300 text-zinc-500 hover:border-red-600 hover:text-red-600 transition-colors">
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </article>
  );
};
