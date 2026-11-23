import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ToastLayer } from '@/components/ui/toast-layer';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DialogRequest, registerDialogHost, ToastRequest } from '@/lib/confirm';

const TOAST_MS = 2200;
const useNative = Platform.OS !== 'web';

/**
 * confirmAsync / notify / toast 가 띄우는 창을 실제로 그린다. 앱 맨 바깥(_layout)에 한 번만 둔다.
 */
export function DialogHost() {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const [toast, setToast] = useState<ToastRequest | null>(null);

  useEffect(
    () =>
      registerDialogHost({
        dialog: (req) => setQueue((q) => [...q, req]),
        toast: (req) => setToast(req),
      }),
    []
  );

  const current = queue.length > 0 ? queue[0] : null;

  function answer(ok: boolean) {
    if (!current) return;
    current.resolve(ok);
    setQueue((q) => q.slice(1));
  }

  return (
    <>
      {/* 요청이 있을 때만 붙인다: 웹에서 Modal 은 붙는 순서대로 쌓이므로, 늦게 붙여야 열린 바텀시트보다 위에 뜬다. */}
      {current ? <DialogModal request={current} onAnswer={answer} /> : null}
      <ToastLayer>{toast ? <Toast key={toast.id} toast={toast} onDone={() => setToast(null)} /> : null}</ToastLayer>
    </>
  );
}

function DialogModal({ request, onAnswer }: { request: DialogRequest | null; onAnswer: (ok: boolean) => void }) {
  const theme = useTheme();
  const confirmBg = request?.destructive ? theme.danger : theme.accent;
  const hasCancel = !!request && request.cancelLabel !== null;
  return (
    <Modal visible={!!request} transparent animationType="fade" onRequestClose={() => onAnswer(false)}>
      <View style={styles.center}>
        <Pressable style={styles.backdrop} onPress={() => onAnswer(false)} accessibilityLabel="닫기" />
        {request ? (
          <View style={[styles.dialog, { backgroundColor: theme.background }]} accessibilityRole="alert">
            <Text style={[styles.title, { color: theme.text }]}>{request.title}</Text>
            <Text style={[styles.message, { color: theme.textSecondary }]}>{request.message}</Text>
            <View style={styles.buttons}>
              {hasCancel ? (
                <Pressable
                  onPress={() => onAnswer(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.btn, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
                  <Text style={[styles.btnText, { color: theme.text }]}>{request.cancelLabel}</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => onAnswer(true)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.btn, { backgroundColor: confirmBg }, pressed && styles.pressed]}>
                <Text style={[styles.btnText, { color: theme.onAccent }]}>{request.confirmLabel}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const TOAST_ICON = { success: 'checkmark-circle', info: 'information-circle', error: 'alert-circle' } as const;

function Toast({ toast, onDone }: { toast: ToastRequest; onDone: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: useNative }).start();
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: useNative }).start(() => onDone());
    }, TOAST_MS);
    return () => clearTimeout(t);
    // 토스트마다 새로 붙으므로(key) 처음 한 번만 돈다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.toastWrap, { bottom: 96 + insets.bottom }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          styles.toast,
          { backgroundColor: theme.text },
          { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] },
        ]}>
        <Ionicons name={TOAST_ICON[toast.kind]} size={18} color={theme.background} />
        <Text style={[styles.toastText, { color: theme.background }]}>{toast.message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  dialog: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: Spacing.four,
    gap: Spacing.two,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  title: { fontSize: 17, fontWeight: '700' },
  message: { fontSize: 14, lineHeight: 21 },
  buttons: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  btn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: Spacing.four, pointerEvents: 'none' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    maxWidth: 440,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
