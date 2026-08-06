import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Header } from '@/components/Header';
import { InvestmentForm, FormValues } from '@/components/InvestmentForm';
import { supabase, Investment } from '@/lib/supabase';
import { buildInvestmentInput, categoryMeta, maturityAmount } from '@/lib/finance';
import { syncNotificationsForInvestment } from '@/lib/notifications';
import { createInstallmentSchedule } from '@/lib/installments';
import { theme } from '@/lib/theme';

export default function AddScreen() {
  const router = useRouter();
  const { reinvestFrom } = useLocalSearchParams<{ reinvestFrom?: string }>();
  const [prefill, setPrefill] = useState<Investment | undefined>(undefined);
  const [loadingPrefill, setLoadingPrefill] = useState(!!reinvestFrom);

  useEffect(() => {
    if (!reinvestFrom) {
      setLoadingPrefill(false);
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from('investments')
        .select('*')
        .eq('id', reinvestFrom)
        .maybeSingle();
      if (!error && data) {
        const source = data as Investment;
        const reinvestAmount = source.maturity_amount ?? maturityAmount(source);
        // Prefill as a fresh investment: today's start date, principal = matured payout,
        // same institution/category/rate/term/compounding as the source.
        setPrefill({
          ...source,
          id: 'reinvest-draft',
          principal: reinvestAmount,
          start_date: new Date().toISOString().slice(0, 10),
          notes: `Reinvested from previous ${source.type} at ${source.institution}`,
        } as Investment);
      }
      setLoadingPrefill(false);
    })();
  }, [reinvestFrom]);

  const handleSubmit = async (values: FormValues) => {
    const input = buildInvestmentInput({
      category: values.category,
      type: values.type || values.category,
      institution: values.institution.trim(),
      principal: parseFloat(values.principal),
      interest_rate: parseFloat(values.interest_rate),
      term_months: parseInt(values.term_months, 10),
      start_date: values.start_date,
      compounding: values.compounding,
      notes: values.notes.trim() || null,
    });
    const { data, error } = await supabase
      .from('investments')
      .insert(input)
      .select()
      .single();
    if (error) throw new Error(error.message);
    if (data) {
      const created = data as any;
      await syncNotificationsForInvestment(created);
      if (categoryMeta(created.category).isRecurring) {
        await createInstallmentSchedule(created);
      }
    }
    router.replace('/(tabs)/investments');
  };

  return (
    <View style={styles.screen}>
      <Header
        title={reinvestFrom ? 'Reinvest' : 'Add Investment'}
        subtitle={reinvestFrom ? 'Prefilled from your matured investment' : 'Record a new investment'}
      />
      {loadingPrefill ? (
        <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          <InvestmentForm initial={prefill} onSubmit={handleSubmit} submitLabel={reinvestFrom ? 'Save Reinvestment' : 'Save Investment'} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
});
