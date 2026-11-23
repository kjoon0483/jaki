// react-dom 은 웹 빌드에 이미 들어 있지만 타입 패키지는 없어서, 쓰는 함수 하나만 적어 둔다.
declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react';
  export function createPortal(children: ReactNode, container: Element | DocumentFragment): ReactPortal;
}
