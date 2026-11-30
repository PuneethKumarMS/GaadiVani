import type { TripTotals } from '../types/trip';
import { formatHours, formatINR } from '../utils/ledger';

interface Props { cashAdvance: number; totals: TripTotals; entryCount: number }

export const MetricsBar = ({ cashAdvance, totals, entryCount }: Props) => {
  const negative = totals.remaining < 0;
  const cards = [
    { id: 'cash-advance', label: 'Cash Advance', value: formatINR(cashAdvance), sub: 'Given at start', cls: 'bg-white text-zinc-950' },
    { id: 'total-spent', label: 'Total Spent', value: formatINR(totals.spent), sub: `${entryCount} ${entryCount === 1 ? 'entry' : 'entries'}`, cls: 'bg-amber-400 text-zinc-950' },
    {
      id: 'cash-remaining', label: 'Cash Remaining', value: formatINR(totals.remaining), sub: negative ? 'Over advance' : 'In hand',
      cls: negative ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white',
    },
    { id: 'detention-hours', label: 'Detention Hours', value: formatHours(totals.detentionHours), sub: `${formatINR(totals.detentionClaim)} claim`, cls: 'bg-violet-700 text-white', always: true },
  ];
  return (
    <div className="sticky top-0 z-30 grid grid-cols-4 gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 sm:py-2.5 bg-zinc-100 border-b-2 border-zinc-950" data-testid="metrics-bar">
      {cards.map((c) => (
        <div key={c.id} data-testid={`metric-${c.id}`} className={`${c.cls} rounded-lg border-2 border-zinc-950 px-1.5 sm:px-3 py-1.5 sm:py-2 min-w-0 shadow-[3px_3px_0_#09090b]`}>
          <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wide sm:tracking-wider opacity-80 leading-tight">{c.label}</p>
          <p className="font-mono font-extrabold text-[13px] min-[400px]:text-[15px] sm:text-2xl tracking-tighter sm:tracking-tight leading-tight truncate" data-testid={`metric-${c.id}-value`}>{c.value}</p>
          <p className={`${'always' in c ? 'block text-[9px] sm:text-[10px] truncate' : 'hidden sm:block text-[10px]'} font-semibold opacity-75`} data-testid={`metric-${c.id}-sub`}>{c.sub}</p>
        </div>
      ))}
    </div>
  );
};
