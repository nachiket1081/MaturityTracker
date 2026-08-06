import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, Investment } from '@/lib/supabase';
import { syncNotificationsForInvestment, removeNotificationsForInvestment } from '@/lib/notifications';
import { deleteInstallmentSchedule } from '@/lib/installments';
import { useAuth } from '@/lib/auth';

const CACHE_KEY = 'maturitytrack_investments_cache_v1';

async function readCache(): Promise<Investment[] | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Investment[]) : null;
  } catch {
    return null;
  }
}

async function writeCache(data: Investment[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore — worst case, offline fallback just won't have fresh data
  }
}

export function useInvestments() {
  const { session } = useAuth();
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!session) {
      setInvestments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('investments')
      .select('*')
      .order('maturity_date', { ascending: true });

    if (error) {
      // Network/fetch failure: fall back to the last successfully cached list
      // rather than leaving the screen blank.
      const cached = await readCache();
      if (cached && cached.length > 0) {
        setInvestments(cached);
        setIsOffline(true);
        setError(null);
      } else {
        setError(error.message);
        setIsOffline(false);
      }
    } else if (data) {
      const list = data as Investment[];
      setInvestments(list);
      setIsOffline(false);
      await writeCache(list);
      for (const inv of list) {
        await syncNotificationsForInvestment(inv);
      }
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const deleteInvestment = useCallback(async (id: string) => {
    await deleteInstallmentSchedule(id); // cancels installment reminders; DB rows cascade on delete anyway
    const { error } = await supabase.from('investments').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await removeNotificationsForInvestment(id);
    setInvestments((prev) => {
      const next = prev.filter((i) => i.id !== id);
      writeCache(next);
      return next;
    });
  }, []);

  const refetch = fetchAll;

  return { investments, loading, error, isOffline, refetch, deleteInvestment };
}
