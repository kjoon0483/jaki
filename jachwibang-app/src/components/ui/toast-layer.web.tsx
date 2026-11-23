import { PropsWithChildren } from 'react';
import { createPortal } from 'react-dom';

/**
 * 웹: 토스트를 document.body 바로 아래에 붙인다.
 * 바텀시트(Modal)도 body 아래에 따로 붙기 때문에, 앱 화면 안에 그리면 시트에 가려진다.
 * 화면 전체를 덮는 층이라 반드시 클릭을 통과시켜야 한다(pointer-events: none). react-native-web의
 * 인라인 style 은 pointerEvents 를 적용하지 않아서 일반 div 로 감싸고, 토스트가 있을 때만 붙인다.
 */
export function ToastLayer({ children }: PropsWithChildren) {
  if (typeof document === 'undefined' || !children) return null;
  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 10000, pointerEvents: 'none', display: 'flex' }}>{children}</div>,
    document.body
  );
}
