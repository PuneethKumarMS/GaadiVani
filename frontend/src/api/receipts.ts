import type { FuelReading, Receipt } from '../types/trip';

const BACKEND: string | undefined = import.meta.env.REACT_APP_BACKEND_URL || undefined;

function compressToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** AI reads litres / rate / amount from a diesel slip photo; null when offline or unreadable. */
export async function scanFuelSlip(file: File): Promise<FuelReading | null> {
  if (!BACKEND || !navigator.onLine) return null;
  try {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(`${BACKEND}/api/receipts/scan`, { method: 'POST', body: fd });
    if (!res.ok) return null;
    const r = (await res.json()) as Omit<FuelReading, 'source'>;
    return r.amount || r.litres ? { ...r, source: 'ai' } : null;
  } catch {
    return null;
  }
}

/** Uploads to cloud storage; falls back to an on-device copy when offline or no backend. */
export async function uploadReceipt(file: File): Promise<Receipt> {
  const attachedAt = new Date().toISOString();
  if (BACKEND && navigator.onLine) {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${BACKEND}/api/receipts`, { method: 'POST', body: fd });
      if (res.ok) {
        const json = (await res.json()) as { id: string };
        return { url: `${BACKEND}/api/receipts/${json.id}`, source: 'cloud', fileName: file.name, attachedAt };
      }
    } catch {
      /* fall through to local copy */
    }
  }
  return { url: await compressToDataUrl(file), source: 'local', fileName: file.name, attachedAt };
}
