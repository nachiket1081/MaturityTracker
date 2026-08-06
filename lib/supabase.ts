import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error('EXPO_PUBLIC_SUPABASE_URL is required');
}
if (!supabaseAnonKey) {
  throw new Error('EXPO_PUBLIC_SUPABASE_ANON_KEY is required');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export type InvestmentCategory =
  | 'FD'
  | 'RD'
  | 'PPF'
  | 'NSC'
  | 'KVP'
  | 'MIS'
  | 'SCSS'
  | 'SSS'
  | 'BOND'
  | 'TBILL'
  | 'OTHER';

export type Compounding = 'yearly' | 'quarterly' | 'monthly' | 'none';

export interface Investment {
  id: string;
  type: string;
  category: InvestmentCategory;
  institution: string;
  principal: number;
  interest_rate: number;
  term_months: number;
  start_date: string;
  maturity_date: string;
  compounding: Compounding;
  maturity_amount: number | null;
  receipt_path: string | null;
  paid_installments: number | null;
  notes: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export type InvestmentInput = Omit<Investment, 'id' | 'created_at' | 'updated_at' | 'user_id'>;

export interface Installment {
  id: string;
  investment_id: string;
  user_id: string;
  period_index: number;
  due_date: string;
  amount: number;
  paid: boolean;
  paid_date: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  created_at: string;
}
