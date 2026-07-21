import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/lib/theme';
import { ScheduledNotification } from '@/lib/notifications';
import { Bell } from 'lucide-react-native';

interface Props {
  banners: ScheduledNotification[];
  onDismiss: (id: string) => void;
}

export function NotificationBanner({ banners, onDismiss }: Props) {
  const visible = banners[0];
  const slide = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(slide, {
        toValue: 0,
        useNativeDriver: true,
        tension: 60,
        friction: 8,
      }).start();
      const t = setTimeout(() => onDismiss(visible.id), 8000);
      return () => clearTimeout(t);
    }
  }, [visible, slide, onDismiss]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateY: slide }] }]}>
      <Pressable style={styles.container} onPress={() => onDismiss(visible.id)}>
        <View style={styles.iconWrap}>
          <Bell color={theme.text} size={18} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>{visible.title}</Text>
          <Text style={styles.body}>{visible.body}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 44,
    left: 12,
    right: 12,
    zIndex: 100,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.primaryDark,
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  body: {
    color: 'rgba(255,255,255,0.85)',
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
});
