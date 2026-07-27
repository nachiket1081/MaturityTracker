import { useCallback, useEffect, useState } from 'react';
import { supabase, Investment } from '@/lib/supabase';
import { syncNotificationsForInvestment, removeNotificationsForInvestment } from '@/lib/notifications';
import { useAuth } from '@/lib/auth';

export function useInvestments() {
  const { session } = useAuth();
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      setError(error.message);
    } else if (data) {
      setInvestments(data as Investment[]);
      for (const inv of data as Investment[]) {
        await syncNotificationsForInvestment(inv);
      }
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const deleteInvestment = useCallback(async (id: string) => {
    const { error } = await supabase.from('investments').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await removeNotificationsForInvestment(id);
    setInvestments((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const refetch = fetchAll;

  return { investments, loading, error, refetch, deleteInvestment };
}