import { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

/** 토스트를 화면 맨 위 층에 띄우는 자리 (폰 앱). 웹은 toast-layer.web.tsx. */
export function ToastLayer({ children }: PropsWithChildren) {
  return <View style={styles.layer}>{children}</View>;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
});
