import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ComposeSheet } from '@/components/community/compose-sheet';
import { RoomSimulator } from '@/components/room/room-simulator';
import { RoomsSheet } from '@/components/room/rooms-sheet';
import { SaveRoomSheet } from '@/components/room/save-room-sheet';
import type { RoomData, RoomSimulatorHandle } from '@/components/room/sim-bridge';
import { Spacing } from '@/constants/theme';
import { usePinnedRooms } from '@/hooks/use-pinned-rooms';
import { useRooms } from '@/hooks/use-rooms';
import { useTheme } from '@/hooks/use-theme';
import { AttachedRoom, insertPost } from '@/lib/community';
import { confirmAsync, notify, toast } from '@/lib/confirm';
import { useAuth } from '@/state/auth-state';

export default function RoomScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const sim = useRef<RoomSimulatorHandle>(null);
  const { rooms, loading, error, saveRoom, deleteRoom } = useRooms();
  const { pinnedIds, toggle: togglePin } = usePinnedRooms();
  // 홈에서 고정한 방을 눌러 들어오면 그 방을 바로 연다.
  const { roomId, t } = useLocalSearchParams<{ roomId?: string; t?: string }>();
  const openedFromHome = useRef<string | null>(null);

  // The saved room currently open in the editor (null = not saved yet).
  const [current, setCurrent] = useState<{ id: string; name: string } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [shareRoom, setShareRoom] = useState<AttachedRoom | null>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  // 마지막으로 불러오거나 저장한 뒤 방이 바뀌었는지 (3D 화면이 알려 준다).
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const openKey = `${roomId}:${t}`;
    if (!roomId || openedFromHome.current === openKey) return;
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    openedFromHome.current = openKey;
    sim.current?.load(target.data);
    setCurrent({ id: target.id, name: target.name });
  }, [roomId, t, rooms]);

  // 웹: 저장 안 한 변경이 있으면 탭을 닫거나 새로고침할 때 브라우저가 한 번 물어본다.
  useEffect(() => {
    if (Platform.OS !== 'web' || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** 저장하지 않은 변경이 있으면 버려도 되는지 묻는다. 변경이 없으면 묻지 않고 넘어간다. */
  async function okToDiscard(title: string, confirmLabel: string) {
    if (!dirty) return true;
    return confirmAsync(title, '저장하지 않은 변경이 있어요. 지금 방의 변경은 사라져요.', confirmLabel);
  }

  async function snapshot() {
    try {
      return await sim.current!.serialize({ thumb: true });
    } catch (e) {
      notify('방을 읽지 못했어요', (e as Error).message);
      return null;
    }
  }

  async function saveTo(name: string, id?: string) {
    const data = await snapshot();
    if (!data) return { error: '3D 화면에서 방을 읽지 못했어요.' };
    const { room, error: saveError } = await saveRoom(name, data, id);
    if (saveError || !room) return { error: saveError ?? '저장하지 못했어요.' };
    setCurrent({ id: room.id, name: room.name });
    // 미리보기 사진은 비교에 쓰지 않으니 빼고 보낸다.
    const { thumb: _thumb, ...savedState } = data;
    sim.current?.markClean(savedState as RoomData);
    toast(`'${room.name}' 저장했어요`);
    return { error: null };
  }

  async function onSavePress() {
    if (!current) {
      setSaveOpen(true);
      return;
    }
    setBusy('save');
    const { error: saveError } = await saveTo(current.name, current.id);
    setBusy(null);
    if (saveError) notify('저장하지 못했어요', saveError);
  }

  async function onSharePress() {
    setBusy('share');
    const data = await snapshot();
    setBusy(null);
    if (data) setShareRoom({ name: current?.name ?? '내 방', data });
  }

  async function onDelete(room: { id: string; name: string }) {
    if (!(await confirmAsync('방 삭제', `'${room.name}'을(를) 삭제할까요? 이미 커뮤니티에 공유한 글은 그대로 남아요.`, '삭제'))) return;
    const { error: deleteError } = await deleteRoom(room.id);
    if (deleteError) notify('삭제하지 못했어요', deleteError);
    else if (current?.id === room.id) setCurrent(null);
  }

  async function onNew() {
    if (!(await okToDiscard('새 방으로 시작할까요?', '새로 시작'))) return;
    sim.current?.reset();
    setCurrent(null);
    setListOpen(false);
  }

  // 저장된 방을 열어 두고 아무것도 바꾸지 않은 상태.
  const savedClean = !!current && !dirty;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.toolbar, { borderBottomColor: theme.border }]}>
        <Pressable
          style={[styles.roomPicker, { backgroundColor: theme.backgroundElement }]}
          onPress={() => setListOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="내 방 목록">
          <Ionicons name="cube-outline" size={16} color={theme.accent} />
          <Text style={[styles.roomName, { color: theme.text }]} numberOfLines={1}>
            {current?.name ?? '저장 안 된 방'}
          </Text>
          {dirty ? (
            <View
              style={[styles.dirtyDot, { backgroundColor: theme.warm }]}
              accessibilityLabel="저장하지 않은 변경 있음"
            />
          ) : null}
          <View style={styles.spacer} />
          <Ionicons name="chevron-down" size={14} color={theme.textSecondary} />
        </Pressable>
        <Pressable
          style={[styles.toolBtn, { backgroundColor: theme.backgroundElement }]}
          onPress={onSavePress}
          disabled={!!busy}
          accessibilityRole="button"
          accessibilityLabel={savedClean ? '저장됨, 다시 저장' : '저장'}>
          {busy === 'save' ? (
            <ActivityIndicator size="small" color={theme.accent} />
          ) : (
            <>
              <Ionicons
                name={savedClean ? 'checkmark' : 'save-outline'}
                size={16}
                color={savedClean ? theme.textSecondary : theme.text}
              />
              <Text style={[styles.toolText, { color: savedClean ? theme.textSecondary : theme.text }]}>
                {savedClean ? '저장됨' : '저장'}
              </Text>
            </>
          )}
        </Pressable>
        <Pressable
          style={[styles.toolBtn, { backgroundColor: theme.accent }]}
          onPress={onSharePress}
          disabled={!!busy}
          accessibilityRole="button"
          accessibilityLabel="커뮤니티에 공유">
          {busy === 'share' ? (
            <ActivityIndicator size="small" color={theme.onAccent} />
          ) : (
            <>
              <Ionicons name="share-social-outline" size={16} color={theme.onAccent} />
              <Text style={[styles.toolText, { color: theme.onAccent }]}>공유</Text>
            </>
          )}
        </Pressable>
      </View>

      <RoomSimulator ref={sim} onDirtyChange={setDirty} />

      <RoomsSheet
        visible={listOpen}
        rooms={rooms}
        loading={loading}
        error={error}
        currentId={current?.id ?? null}
        pinnedIds={pinnedIds}
        onTogglePin={(r) => togglePin(r.id)}
        onClose={() => setListOpen(false)}
        onOpen={async (r) => {
          if (!(await okToDiscard(`'${r.name}'을(를) 열까요?`, '버리고 열기'))) return;
          sim.current?.load(r.data);
          setCurrent({ id: r.id, name: r.name });
          setListOpen(false);
        }}
        onShare={(r) => {
          setListOpen(false);
          setShareRoom({ name: r.name, data: r.data });
        }}
        onDelete={onDelete}
        onNew={onNew}
      />
      <SaveRoomSheet
        visible={saveOpen}
        defaultName={`내 방 ${rooms.length + 1}`}
        onClose={() => setSaveOpen(false)}
        onSave={(name) => saveTo(name)}
      />
      <ComposeSheet
        visible={!!shareRoom}
        fixedRoom={shareRoom}
        onClose={() => setShareRoom(null)}
        onSubmit={async (body, topic, room) => {
          if (!session) return { error: '로그인이 필요해요.' };
          const { error: postError } = await insertPost(session.user.id, body, topic, room);
          if (!postError) toast('커뮤니티에 올렸어요');
          return { error: postError };
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  roomPicker: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 12,
  },
  roomName: { flexShrink: 1, fontSize: 14, fontWeight: '700' },
  dirtyDot: { width: 8, height: 8, borderRadius: 4 },
  spacer: { flex: 1 },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    minWidth: 66,
    borderRadius: 12,
  },
  toolText: { fontSize: 13, fontWeight: '700' },
});
