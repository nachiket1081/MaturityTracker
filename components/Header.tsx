import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { theme } from '@/lib/theme';

interface Props {
  title: string;
  subtitle?: string;
  style?: ViewStyle;
}

export function Header({ title, subtitle, style }: Props) {
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
  },
  title: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    marginTop: 4,
  },
});
