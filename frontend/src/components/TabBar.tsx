import { Building2, Calculator, Mic } from 'lucide-react';
import type { AppTab } from '../types/trip';

const TABS: { id: AppTab; label: string; Icon: typeof Mic }[] = [
  { id: 'cockpit', label: 'Voice Log', Icon: Mic },
  { id: 'hisaab', label: 'Hisaab', Icon: Calculator },
  { id: 'owner', label: 'Fleet Owner', Icon: Building2 },
];

export const TabBar = ({ tab, onTab }: { tab: AppTab; onTab: (t: AppTab) => void }) => (
  <nav className="grid grid-cols-3 bg-white border-b-2 border-zinc-950" role="tablist" data-testid="tab-bar">
    {TABS.map(({ id, label, Icon }) => (
      <button key={id} role="tab" aria-selected={tab === id} onClick={() => onTab(id)} data-testid={`tab-${id}`}
        className={`h-12 flex items-center justify-center gap-1.5 text-sm font-bold uppercase tracking-wide border-b-4 transition-colors ${tab === id ? 'border-amber-500 text-zinc-950 bg-amber-50' : 'border-transparent text-zinc-500 hover:text-zinc-900'}`}>
        <Icon size={16} /> {label}
      </button>
    ))}
  </nav>
);
