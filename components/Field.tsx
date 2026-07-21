import { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { theme } from '@/lib/theme';

interface FieldProps {
  label: string;
  error?: string;
  children?: ReactNode;
}

export function Field({ label, error, children }: FieldProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

interface InputProps extends TextInputProps {
  error?: string;
  label: string;
  prefix?: string;
}

export function Input({ label, error, prefix, ...props }: InputProps) {
  return (
    <Field label={label} error={error}>
      <View style={[styles.inputWrap, error ? styles.inputWrapError : null]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          style={styles.input}
          placeholderTextColor={theme.textMuted}
          autoCorrect={false}
          {...props}
        />
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 14,
  },
  label: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surfaceAlt,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  inputWrapError: {
    borderColor: theme.error,
  },
  input: {
    flex: 1,
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 16,
    paddingVertical: 12,
  },
  prefix: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    marginRight: 6,
  },
  error: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 4,
  },
});
