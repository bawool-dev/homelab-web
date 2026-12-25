import { useEffect } from 'react';

/**
 * Windows 등 데스크톱 마우스 휠(노치당 ~100px)이 작은 스크롤 박스(히어로 답변·채팅창)에서
 * 한 번에 과도하게 점프하는 현상을 완화합니다.
 * 콜백 ref로 실제 DOM 요소를 받아 AnimatePresence 지연 마운트에서도 안정적으로 동작하며,
 * 정밀 트랙패드(작은 delta)와 Ctrl/Meta 줌 제스처는 브라우저 기본 동작을 유지합니다.
 */
export function useGentleWheelScroll(
  element: HTMLElement | null,
  factor = 0.4,
  maxStepPx = 44,
) {
  useEffect(() => {
    if (!element) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (element.scrollHeight <= element.clientHeight + 2) return;

      let rawPx = e.deltaY;
      if (e.deltaMode === 1) {
        rawPx = e.deltaY * 16;
      } else if (e.deltaMode === 2) {
        rawPx = e.deltaY * element.clientHeight * 0.5;
      }

      // 정밀 트랙패드 미세 스크롤(< 36px)은 네이티브 관성 유지
      if (Math.abs(rawPx) < 36) return;

      const damped = Math.sign(rawPx) * Math.min(Math.abs(rawPx) * factor, maxStepPx);
      e.preventDefault();
      element.scrollTop += damped;
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', handleWheel);
    };
  }, [element, factor, maxStepPx]);
}
