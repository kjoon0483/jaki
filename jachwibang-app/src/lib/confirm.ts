import { Alert, Platform } from 'react-native';

/**
 * 확인창·알림·토스트를 어디서든 함수 한 줄로 띄운다.
 * 웹: 브라우저 기본 confirm/alert 대신 앱 디자인의 창(DialogHost)을 띄운다.
 * 폰 앱: 확인창·알림은 OS 기본 창(Alert)을 그대로 쓴다. 바텀시트 위에서도 안정적으로 뜨기 때문이다.
 * 토스트는 두 곳 모두 앱의 토스트(DialogHost)를 쓴다.
 */

export type DialogRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  /** null이면 버튼 하나짜리 알림. */
  cancelLabel: string | null;
  /** 확인 버튼을 빨간색으로 (삭제·탈퇴처럼 되돌릴 수 없는 일). */
  destructive: boolean;
  resolve: (ok: boolean) => void;
};

export type ToastKind = 'success' | 'info' | 'error';
export type ToastRequest = { id: number; message: string; kind: ToastKind };

type Host = { dialog: (req: DialogRequest) => void; toast: (req: ToastRequest) => void };
let host: Host | null = null;
let toastId = 1;

/** DialogHost가 화면에 붙을 때 등록한다. 돌려준 함수로 등록을 푼다. */
export function registerDialogHost(h: Host) {
  host = h;
  return () => {
    if (host === h) host = null;
  };
}

// 삭제·탈퇴·나가기처럼 되돌릴 수 없는 일을 묻는 확인 버튼 글자.
const DESTRUCTIVE = ['삭제', '탈퇴', '계속', '새로 시작', '차단', '버리고 열기'];

/** 예/아니오 확인창. */
export function confirmAsync(title: string, message: string, confirmLabel = '확인'): Promise<boolean> {
  const destructive = DESTRUCTIVE.includes(confirmLabel);
  if (Platform.OS === 'web') {
    if (!host) return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    const h = host;
    return new Promise((resolve) => h.dialog({ title, message, confirmLabel, cancelLabel: '취소', destructive, resolve }));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: '취소', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

/** 버튼 하나짜리 알림 (주로 실패 안내). */
export function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    if (host) host.dialog({ title, message, confirmLabel: '확인', cancelLabel: null, destructive: false, resolve: () => {} });
    else window.alert(`${title}\n\n${message}`);
  } else Alert.alert(title, message);
}

/** 잠깐 떴다 사라지는 짧은 안내 ("저장했어요"). 화면을 막지 않는다. */
export function toast(message: string, kind: ToastKind = 'success') {
  host?.toast({ id: toastId++, message, kind });
}
