import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './hooks/AuthContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { App } from './App';
import { tryRecoverFromChunkError } from './utils/chunkRecovery';
import './index.css';

// 배포 직후 기존에 열려 있던 탭이 예전 해시 청크를 요청해 404가 나면 1회 자동 새로고침으로 새 버전을 로드
window.addEventListener('vite:preloadError', (event) => {
  if (tryRecoverFromChunkError()) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          {/* OS의 '동작 줄이기' 설정 시 이동·회전 애니메이션을 끄고 투명도 변화만 남김 */}
          <MotionConfig reducedMotion="user">
            <App />
          </MotionConfig>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
