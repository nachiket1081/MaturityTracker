import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Header } from '@/components/Header';
import { InvestmentForm, FormValues } from '@/components/InvestmentForm';
import { supabase } from '@/lib/supabase';
import { buildInvestmentInput } from '@/lib/finance';
import { syncNotificationsForInvestment } from '@/lib/notifications';
import { theme } from '@/lib/theme';

export default function AddScreen() {
  const router = useRouter();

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
      await syncNotificationsForInvestment(data as any);
    }
    router.replace('/(tabs)/investments');
  };

  return (
    <View style={styles.screen}>
      <Header title="Add Investment" subtitle="Record a new investment" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <InvestmentForm onSubmit={handleSubmit} submitLabel="Save Investment" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
});
