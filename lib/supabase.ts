import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL as string;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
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
  notes: string | null;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export type InvestmentInput = Omit<Investment, 'id' | 'created_at' | 'updated_at' | 'user_id'>;

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  provider: string | null;
  created_at: string;
}
