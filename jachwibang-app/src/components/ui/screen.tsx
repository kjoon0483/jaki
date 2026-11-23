import { PropsWithChildren, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, NativeScrollEvent, NativeSyntheticEvent, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Standard tab screen: safe area, scroll, centered max-width column and a page header.
 * `floating` renders above the scroll view (e.g. a floating action button). It slides away while
 * the user scrolls down to read (so it never covers text) and comes back on any scroll up.
 */
export function Screen({
  title,
  eyebrow,
  right,
  floating,
  refreshing,
  onRefresh,
  children,
}: PropsWithChildren<{
  title: string;
  eyebrow?: string;
  right?: ReactNode;
  floating?: ReactNode;
  /** Enables pull-to-refresh when provided. */
  onRefresh?: () => void;
  refreshing?: boolean;
}>) {
  const theme = useTheme();
  const [floatHidden, setFloatHidden] = useState(false);
  const lastY = useRef(0);
  const [floatAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(floatAnim, { toValue: floatHidden ? 1 : 0, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [floatHidden, floatAnim]);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    const dy = y - lastY.current;
    const atBottom = y + layoutMeasurement.height >= contentSize.height - 24;
    if (y < 60 || atBottom) setFloatHidden(false);
    else if (dy > 8) setFloatHidden(true);
    else if (dy < -8) setFloatHidden(false);
    if (Math.abs(dy) > 8) lastY.current = y;
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={floating ? onScroll : undefined}
        scrollEventThrottle={32}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={theme.accent} /> : undefined
        }>
        <View style={styles.header}>
          <View style={styles.headerText}>
            {eyebrow ? <Text style={[styles.eyebrow, { color: theme.textSecondary }]}>{eyebrow}</Text> : null}
            <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
      {floating ? (
        <Animated.View
          style={[
            styles.floatLayer,
            {
              opacity: floatAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              transform: [{ translateY: floatAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 96] }) }],
            },
            floatHidden && styles.noTouch,
          ]}>
          {floating}
        </Animated.View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  // The button inside keeps its own absolute position; this layer only moves it.
  floatLayer: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
  noTouch: { pointerEvents: 'none' },
  content: {
    padding: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: Spacing.three },
  headerText: { flex: 1, gap: 2 },
  eyebrow: { fontSize: 13 },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3 },
});
