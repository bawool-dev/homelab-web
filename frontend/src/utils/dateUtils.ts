/**
 * 브라우저 로컬 타임존(KST) 기준 YYYY-MM-DD / YYYY-MM 날짜 유틸리티.
 * UTC 기준 toISOString() 대신 로컬 연·월·일을 사용해 자정~오전 9시 KST 날짜 밀림을 방지합니다.
 */
export function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMonth(): string {
  return getLocalToday().slice(0, 7);
}

export function shiftMonth(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split('-');
  const dt = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}
