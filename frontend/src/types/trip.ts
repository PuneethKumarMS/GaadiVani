export type Category =
  | 'Diesel'
  | 'Loading/Hamali'
  | 'Toll/RTO'
  | 'Repair'
  | 'Food/Bhatta'
  | 'Detention'
  | 'Other';

export const CATEGORIES: Category[] = [
  'Diesel',
  'Loading/Hamali',
  'Toll/RTO',
  'Repair',
  'Food/Bhatta',
  'Detention',
  'Other',
];

export type ApprovalStatus = 'pending' | 'approved' | 'flagged';

export type ReceiptSource = 'cloud' | 'local' | 'sample';

export interface Receipt {
  url: string;
  source: ReceiptSource;
  fileName?: string;
  attachedAt: string;
}

export interface FuelReading {
  litres: number | null;
  rate: number | null;
  amount: number | null;
  pumpName: string | null;
  source: 'ai' | 'sample';
}

export interface TripEntry {
  fuel?: FuelReading;
  ownerNote?: string;
  id: string;
  category: Category;
  label: string;
  amount: number;
  hours: number;
  location: string;
  transcript: string;
  createdAt: string;
  status: ApprovalStatus;
  receipt?: Receipt;
}

export interface Trip {
  id: string;
  vehicle: string;
  origin: string;
  destination: string;
  cashAdvance: number;
  detentionRate: number;
  startedAt: string;
  closedAt?: string;
  entries: TripEntry[];
}

export type LanguageCode = 'hinglish' | 'kannada' | 'hindi' | 'tamil';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  native: string;
  speechLang: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'hinglish', label: 'Hinglish', native: 'Hinglish', speechLang: 'hi-IN' },
  { code: 'kannada', label: 'Kannada', native: 'ಕನ್ನಡ', speechLang: 'kn-IN' },
  { code: 'hindi', label: 'Hindi', native: 'हिन्दी', speechLang: 'hi-IN' },
  { code: 'tamil', label: 'Tamil', native: 'தமிழ்', speechLang: 'ta-IN' },
];

export type ParsedEntry = Pick<TripEntry, 'category' | 'label' | 'amount' | 'hours' | 'location'>;

export type ParseResult =
  | { kind: 'entries'; entries: ParsedEntry[]; missing: Category[] }
  | { kind: 'missing'; missing: Category[] }
  | { kind: 'edit'; category?: Category; oldValue?: number; newValue: number }
  | { kind: 'delete' }
  | { kind: 'startTrip'; origin: string; destination: string; cashAdvance: number; vehicle?: string }
  | { kind: 'finishTrip' }
  | { kind: 'unknown' };

export interface TripTotals {
  spent: number;
  remaining: number;
  detentionHours: number;
  detentionClaim: number;
  byCategory: Record<Category, number>;
}

export type AppTab = 'cockpit' | 'hisaab' | 'owner';

export interface PersistedState {
  trip: Trip;
  history: Trip[];
  language: LanguageCode;
  whisperBoost: boolean;
  voiceOn: boolean;
}
