import { useEffect } from 'react';
import { Undo2 } from 'lucide-react';

export interface UndoState { id: string; message: string }

interface Props { undo: UndoState; onUndo: () => void; onExpire: () => void; position: 'top' | 'raised' | 'bottom' }

const POSITION = { top: 'top-3', raised: 'bottom-[228px] sm:bottom-[244px]', bottom: 'bottom-4' };

export const UndoToast = ({ undo, onUndo, onExpire, position }: Props) => {
  useEffect(() => {
    const t = setTimeout(onExpire, 5000);
    return () => clearTimeout(t);
  }, [undo.id, onExpire]);

  return (
    <div className={`fixed inset-x-0 z-[80] px-3 ${POSITION[position]}`}>
      <div key={undo.id} className="gv-rise max-w-md mx-auto bg-white border-2 border-zinc-950 rounded-xl shadow-[4px_4px_0_#09090b] overflow-hidden" data-testid="undo-toast" role="status">
        <div className="flex items-center gap-3 px-3 py-2.5">
          <p className="flex-1 text-sm font-bold text-zinc-900" data-testid="undo-toast-message">{undo.message}</p>
          <button onClick={onUndo} data-testid="undo-toast-btn"
            className="h-10 px-3 rounded-lg bg-zinc-950 text-amber-400 font-black text-xs uppercase flex items-center gap-1.5 hover:bg-zinc-800 transition-colors">
            <Undo2 size={15} /> Undo
          </button>
        </div>
        <div className="h-1.5 bg-amber-500 gv-countdown" />
      </div>
    </div>
  );
};
