const CHUNK_RELOAD_KEY = 'bwlab_chunk_reload';
const CHUNK_RELOAD_COOLDOWN_MS = 10_000;
let reloadInProgress = false;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  const combined = `${name} ${message}`.toLowerCase();
  return (
    combined.includes('chunkloaderror') ||
    combined.includes('loading chunk') ||
    combined.includes('failed to fetch dynamically imported module') ||
    combined.includes('error loading dynamically imported module') ||
    combined.includes('importing a module script failed')
  );
}

export function isChunkReloadInProgress(): boolean {
  return reloadInProgress;
}

export function canReloadForChunkError(): boolean {
  if (reloadInProgress) return true;
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
    return Date.now() - last >= CHUNK_RELOAD_COOLDOWN_MS;
  } catch {
    return false;
  }
}

/**
 * 배포 직후 옛 해시 청크 404 발생 시 10초 쿨다운 내에서 1회만 자동 새로고침합니다.
 * main.tsx(vite:preloadError)와 ErrorBoundary가 동일한 쿨다운 키와 진행 상태를 공유해 충돌/오류 깜빡임을 방지합니다.
 */
export function tryRecoverFromChunkError(): boolean {
  if (reloadInProgress) return true;
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
    if (Date.now() - last < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // private mode 등 sessionStorage 접근 불가 시 무한 루프 방지를 위해 자동 새로고침 생략
    return false;
  }
  reloadInProgress = true;
  window.location.reload();
  return true;
}
