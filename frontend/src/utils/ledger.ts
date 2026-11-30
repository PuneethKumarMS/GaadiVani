import { CATEGORIES } from '../types/trip';
import type { Category, FuelReading, Trip, TripEntry, TripTotals } from '../types/trip';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const formatINR = (n: number) =>
  (n < 0 ? '-₹' : '₹') + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const formatHours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1)} hrs`;

export const needsReceipt = (e: TripEntry) =>
  (e.category === 'Diesel' || e.category === 'Repair') && e.amount > 1000 && !e.receipt;

export function computeTotals(trip: Trip): TripTotals {
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  let spent = 0;
  let detentionHours = 0;
  trip.entries.forEach((e) => {
    spent += e.amount;
    detentionHours += e.hours;
    byCategory[e.category] += e.category === 'Detention' ? e.hours : e.amount;
  });
  const detentionClaim = detentionHours * (trip.detentionRate ?? 0);
  return { spent, remaining: trip.cashAdvance - spent, detentionHours, detentionClaim, byCategory };
}

const makeEntry = (p: Partial<TripEntry> & Pick<TripEntry, 'category' | 'amount' | 'location' | 'label'>, minsAgo: number): TripEntry => ({
  id: uid(),
  hours: 0,
  transcript: '',
  status: 'pending',
  createdAt: new Date(Date.now() - minsAgo * 60000).toISOString(),
  ...p,
});

export const DEFAULT_DETENTION_RATE = 200;

export function createDemoTrip(): Trip {
  return {
    id: uid(),
    vehicle: 'KA-09-AB-1234',
    origin: 'Mysuru',
    destination: 'Bhiwandi',
    cashAdvance: 15000,
    detentionRate: DEFAULT_DETENTION_RATE,
    startedAt: new Date(Date.now() - 26 * 3600000).toISOString(),
    entries: [
      makeEntry({ category: 'Toll/RTO', label: 'Toll/RTO', amount: 650, location: 'Tumakuru Toll', transcript: 'Tumakuru toll pe 650 diye' }, 1300),
      makeEntry({ category: 'Toll/RTO', label: 'Weighbridge/Kaanta', amount: 200, location: 'Hubballi', transcript: 'Hubballi kaanta 200 rupaye' }, 640),
    ],
  };
}

export function netSettlement(trip: Trip) {
  const { spent } = computeTotals(trip);
  const diff = trip.cashAdvance - spent;
  return {
    label: diff >= 0 ? 'Driver Returns to Owner' : 'Owner Owes Driver',
    amount: Math.abs(diff),
    driverOwes: diff >= 0,
  };
}

export function buildWhatsAppText(trip: Trip): string {
  const t = computeTotals(trip);
  const net = netSettlement(trip);
  const lines = trip.entries.map((e, i) => {
    const value = e.category === 'Detention' ? formatHours(e.hours) : formatINR(e.amount);
    const bill = e.receipt ? ' [bill]' : '';
    const fuel = e.fuel?.litres ? ` (${e.fuel.litres} L)` : '';
    return `${i + 1}. ${e.category}${e.label !== e.category ? ` (${e.label})` : ''} - ${value}${fuel} @ ${e.location}${bill}`;
  });
  const claim = t.detentionClaim
    ? [`Detention Claim (consignee): ${formatHours(t.detentionHours)} x ${formatINR(trip.detentionRate)}/hr = ${formatINR(t.detentionClaim)}`]
    : [];
  return [
    '*GaadiVani Trip Hisaab*',
    `Vehicle: ${trip.vehicle}`,
    `Route: ${trip.origin} → ${trip.destination}`,
    `Cash Advance: ${formatINR(trip.cashAdvance)}`,
    '------------------------',
    ...(lines.length ? lines : ['No entries logged']),
    '------------------------',
    `Total Spent: ${formatINR(t.spent)}`,
    `Detention: ${formatHours(t.detentionHours)}`,
    ...claim,
    `*${net.label}: ${formatINR(net.amount)}*`,
  ].join('\n');
}

const SAMPLE_RATE = 92.4;

export function sampleFuelReading(e: TripEntry): FuelReading {
  return {
    litres: Math.round((e.amount / SAMPLE_RATE) * 100) / 100,
    rate: SAMPLE_RATE,
    amount: e.amount,
    pumpName: `Highway Fuel Station, ${e.location}`,
    source: 'sample',
  };
}

export function buildSampleReceipt(e: TripEntry): string {
  const date = new Date(e.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  const title = e.category === 'Diesel' ? 'HIGHWAY FUEL STATION' : 'HIGHWAY TYRE & REPAIR WORKS';
  const line = e.category === 'Diesel' ? `HSD ${sampleFuelReading(e).litres} L @ ₹${SAMPLE_RATE.toFixed(2)}` : `${e.label} service charge`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480">
<rect width="360" height="480" fill="#fffdf5"/><rect x="10" y="10" width="340" height="460" fill="none" stroke="#18181b" stroke-width="2" stroke-dasharray="6 4"/>
<text x="180" y="54" font-family="monospace" font-size="17" font-weight="700" text-anchor="middle">${title}</text>
<text x="180" y="78" font-family="monospace" font-size="13" text-anchor="middle">${e.location}</text>
<line x1="30" y1="96" x2="330" y2="96" stroke="#18181b"/>
<text x="30" y="126" font-family="monospace" font-size="13">Date: ${date}</text>
<text x="30" y="150" font-family="monospace" font-size="13">Vehicle: KA-09-AB-1234</text>
<text x="30" y="174" font-family="monospace" font-size="13">${line}</text>
<line x1="30" y1="196" x2="330" y2="196" stroke="#18181b"/>
<text x="30" y="232" font-family="monospace" font-size="20" font-weight="700">TOTAL  ${formatINR(e.amount)}</text>
<text x="30" y="260" font-family="monospace" font-size="12">Paid: CASH  |  Bill No: GV${e.id.slice(0, 6).toUpperCase()}</text>
<g transform="rotate(-14 240 360)"><circle cx="240" cy="360" r="62" fill="none" stroke="#dc2626" stroke-width="5"/><circle cx="240" cy="360" r="50" fill="none" stroke="#dc2626" stroke-width="2"/>
<text x="240" y="352" font-family="monospace" font-size="22" font-weight="900" fill="#dc2626" text-anchor="middle">PAID</text>
<text x="240" y="376" font-family="monospace" font-size="11" font-weight="700" fill="#dc2626" text-anchor="middle">STAMPED</text></g>
<text x="30" y="450" font-family="monospace" font-size="11">Thank you. Drive safe.</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
