import { useEffect, useState } from 'react';
import { Animated, DimensionValue, Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * 불러오는 동안 실제 내용 자리에 미리 보여주는 회색 뼈대.
 * 빙글빙글 도는 표시보다 화면 모양이 먼저 잡혀서, 내용이 들어올 때 덜 덜컹거리고 더 빨리 느껴진다.
 */
export function Skeleton({
  width = '100%',
  height = 12,
  radius = 6,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: theme.backgroundSelected },
        { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
        style,
      ]}
    />
  );
}

/** 아이콘 + 두 줄 글 + 오른쪽 금액 모양의 목록 뼈대 (가계부 내역, 저장한 방 목록). */
export function ListSkeleton({ rows = 3, inCard = true }: { rows?: number; inCard?: boolean }) {
  const body = (
    <View style={styles.list} accessibilityLabel="불러오는 중" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton width={32} height={32} radius={16} />
          <View style={styles.lines}>
            <Skeleton width={i % 2 ? '45%' : '60%'} height={13} />
            <Skeleton width="30%" height={10} />
          </View>
          <Skeleton width={64} height={13} />
        </View>
      ))}
    </View>
  );
  return inCard ? <Card>{body}</Card> : body;
}

/** 커뮤니티 글 카드 뼈대: 작성자, 본문 두 줄, 사진 자리, 좋아요·댓글. */
export function PostSkeleton({ photo = false }: { photo?: boolean }) {
  return (
    <Card style={styles.post}>
      <View style={styles.row} accessibilityLabel="글 불러오는 중" accessibilityRole="progressbar">
        <Skeleton width={36} height={36} radius={18} />
        <View style={styles.lines}>
          <Skeleton width="35%" height={13} />
          <Skeleton width="20%" height={10} />
        </View>
      </View>
      <View style={styles.body}>
        <Skeleton width="92%" height={14} />
        <Skeleton width="70%" height={14} />
      </View>
      {photo ? <Skeleton width="72%" height={200} radius={12} /> : null}
      <View style={styles.actions}>
        <Skeleton width={36} height={14} />
        <Skeleton width={36} height={14} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three, paddingVertical: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  lines: { flex: 1, gap: Spacing.two },
  body: { gap: Spacing.two },
  post: { gap: Spacing.three },
  actions: { flexDirection: 'row', gap: Spacing.four },
});
