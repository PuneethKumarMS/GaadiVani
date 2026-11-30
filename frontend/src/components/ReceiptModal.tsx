import { useEffect, useRef, useState } from 'react';
import { Camera, CloudUpload, Fuel, Loader2, ReceiptText, ScanLine, Stamp, X } from 'lucide-react';
import { toast } from 'sonner';
import type { FuelReading, Receipt, TripEntry } from '../types/trip';
import { buildSampleReceipt, formatINR, sampleFuelReading } from '../utils/ledger';
import { scanFuelSlip, uploadReceipt } from '../api/receipts';

interface Props {
  entry: TripEntry;
  queueLeft: number;
  onSave: (id: string, receipt: Receipt, patch: Partial<TripEntry>) => void;
  onClose: () => void;
}

const SOURCE_LABEL = { cloud: 'Saved to cloud storage', local: 'Saved on this phone (offline copy)', sample: 'Stamped sample receipt' };

const SlipReadout = ({ reading, entry, apply, onApply }: { reading: FuelReading; entry: TripEntry; apply: boolean; onApply: (v: boolean) => void }) => {
  const mismatch = reading.amount !== null && reading.amount !== entry.amount;
  const cells = [
    { k: 'Litres', v: reading.litres !== null ? `${reading.litres} L` : '—' },
    { k: 'Rate', v: reading.rate !== null ? `${formatINR(reading.rate)}/L` : '—' },
    { k: 'Amount', v: reading.amount !== null ? formatINR(reading.amount) : '—' },
  ];
  return (
    <div className="mt-3 rounded-lg border-2 border-zinc-950 bg-amber-50 p-3" data-testid="slip-readout">
      <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
        <ScanLine size={13} /> Slip reading {reading.source === 'ai' ? '(AI)' : '(sample)'}
      </p>
      <div className="grid grid-cols-3 gap-2 mt-2">
        {cells.map((c) => (
          <div key={c.k} className="bg-white rounded-md border-2 border-zinc-950 px-2 py-1.5" data-testid={`slip-${c.k.toLowerCase()}`}>
            <p className="text-[10px] font-bold uppercase text-zinc-500">{c.k}</p>
            <p className="font-mono font-extrabold text-sm">{c.v}</p>
          </div>
        ))}
      </div>
      {reading.pumpName && <p className="mt-2 text-xs font-semibold flex items-center gap-1" data-testid="slip-pump"><Fuel size={12} /> {reading.pumpName}</p>}
      {mismatch && (
        <label className="mt-2 flex items-center gap-2 text-sm font-bold text-red-700" data-testid="slip-mismatch">
          <input type="checkbox" checked={apply} onChange={(e) => onApply(e.target.checked)} className="w-5 h-5 accent-amber-500" data-testid="slip-apply-checkbox" />
          Slip says {formatINR(reading.amount!)} — update entry from {formatINR(entry.amount)}
        </label>
      )}
    </div>
  );
};

export const ReceiptModal = ({ entry, queueLeft, onSave, onClose }: Props) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Receipt | undefined>(entry.receipt);
  const [reading, setReading] = useState<FuelReading | undefined>(entry.fuel);
  const [apply, setApply] = useState(true);
  const [busy, setBusy] = useState(false);
  const isDiesel = entry.category === 'Diesel';

  useEffect(() => {
    setPreview(entry.receipt);
    setReading(entry.fuel);
    setApply(true);
  }, [entry.id, entry.receipt, entry.fuel]);

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const [receipt, scanned] = await Promise.all([uploadReceipt(file), isDiesel ? scanFuelSlip(file) : Promise.resolve(null)]);
      setPreview(receipt);
      setReading(scanned ?? undefined);
      if (isDiesel && !scanned) toast.info('Could not read the slip automatically. Amount kept as spoken.');
    } catch {
      toast.error('Could not read this image. Try a JPG or PNG photo.');
    } finally {
      setBusy(false);
    }
  };

  const attachSample = () => {
    setPreview({ url: buildSampleReceipt(entry), source: 'sample', fileName: 'stamped-sample.svg', attachedAt: new Date().toISOString() });
    if (isDiesel) setReading(sampleFuelReading(entry));
  };

  const save = () => {
    if (!preview) return;
    const patch: Partial<TripEntry> = reading ? { fuel: reading } : {};
    if (reading?.amount && apply && reading.amount !== entry.amount) patch.amount = reading.amount;
    onSave(entry.id, preview, patch);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-zinc-950/70 backdrop-blur-sm" data-testid="receipt-modal" role="dialog" aria-modal="true">
      <div className="gv-drawer w-full max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border-4 border-zinc-950 p-4 sm:p-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 flex items-center gap-1"><ReceiptText size={13} /> Bill required above ₹1,000</p>
            <h2 className="font-display font-black text-xl tracking-tight mt-0.5" data-testid="receipt-modal-title">
              {entry.category} · {formatINR(entry.amount)}
            </h2>
            <p className="text-sm font-semibold text-zinc-600">{entry.location}</p>
          </div>
          <button onClick={onClose} data-testid="receipt-modal-close" aria-label="Close" className="w-10 h-10 grid place-items-center rounded-md border-2 border-zinc-950 hover:bg-zinc-100">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 aspect-[4/3] rounded-xl border-2 border-dashed border-zinc-400 bg-zinc-50 grid place-items-center overflow-hidden" data-testid="receipt-preview">
          {busy ? (
            <div className="flex flex-col items-center gap-2 text-zinc-600">
              <Loader2 className="animate-spin" size={32} />
              {isDiesel && <p className="text-xs font-bold" data-testid="slip-scanning">Uploading & reading slip…</p>}
            </div>
          ) : preview ? (
            <img src={preview.url} alt="Receipt preview" className="w-full h-full object-contain" data-testid="receipt-preview-img" />
          ) : (
            <p className="text-sm font-semibold text-zinc-500 px-6 text-center">Take a photo of the pump slip or repair bill</p>
          )}
        </div>
        {preview && <p className="mt-1.5 text-xs font-bold text-emerald-700" data-testid="receipt-source">{SOURCE_LABEL[preview.source]}</p>}
        {reading && !busy && <SlipReadout reading={reading} entry={entry} apply={apply} onApply={setApply} />}

        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" data-testid="receipt-file-input"
          onChange={(e) => onFile(e.target.files?.[0])} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={() => fileRef.current?.click()} disabled={busy} data-testid="receipt-upload-btn"
            className="h-14 rounded-lg bg-zinc-950 text-amber-400 font-bold text-sm flex items-center justify-center gap-2 border-2 border-zinc-950 hover:bg-zinc-800 transition-colors disabled:opacity-60">
            <Camera size={18} /> Upload Photo
          </button>
          <button onClick={attachSample} disabled={busy} data-testid="receipt-sample-btn"
            className="h-14 rounded-lg bg-white text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 border-2 border-zinc-950 hover:bg-amber-100 transition-colors">
            <Stamp size={18} /> Stamped Sample
          </button>
        </div>
        <button onClick={save} disabled={!preview || busy} data-testid="receipt-save-btn"
          className="mt-2 w-full h-14 rounded-lg bg-amber-500 text-zinc-950 font-black uppercase tracking-wide border-2 border-zinc-950 shadow-[0_4px_0_#92400e] active:translate-y-1 active:shadow-none disabled:opacity-40 disabled:shadow-none flex items-center justify-center gap-2 transition-transform">
          <CloudUpload size={18} /> Save Bill {queueLeft > 0 && `(+${queueLeft} more)`}
        </button>
        <button onClick={onClose} data-testid="receipt-skip-btn" className="mt-2 w-full h-11 text-sm font-bold text-zinc-600 underline underline-offset-4">
          Skip for now
        </button>
      </div>
    </div>
  );
};
