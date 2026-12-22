import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Home, RotateCcw } from 'lucide-react';
import { BUDDIES } from '../../content/buddies';
import {
  canReloadForChunkError,
  isChunkLoadError,
  isChunkReloadInProgress,
  tryRecoverFromChunkError,
} from '../../utils/chunkRecovery';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  reloading: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    isChunkError: false,
    reloading: false,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const isChunkError = isChunkLoadError(error);
    return {
      hasError: true,
      isChunkError,
      reloading: isChunkReloadInProgress() || (isChunkError && canReloadForChunkError()),
    };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    if (isChunkLoadError(error)) {
      const triggered = tryRecoverFromChunkError();
      if (triggered !== this.state.reloading) {
        this.setState({ reloading: triggered });
      }
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.reloading) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F3] px-4 text-center text-[#2B2520]">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E2D6C5] border-t-[#5B8A68]" />
          <p className="mt-4 text-sm font-semibold">새 버전으로 화면을 다시 불러오고 있어요...</p>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F3] px-4 py-16 text-[#2B2520]">
        <div className="w-full max-w-md rounded-3xl border border-[#E8DFD3] bg-white p-7 text-center shadow-[0_18px_40px_-20px_rgba(43,37,32,0.2)]">
          <img
            src={BUDDIES.buggy.sprites.active}
            alt="buggy"
            className="mx-auto h-20 w-20 object-contain"
            draggable={false}
          />
          <p className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-widest text-[#B84734]">
            Unexpected Render Error
          </p>
          <h1 className="mt-1.5 font-display text-xl font-extrabold text-[#2B2520]">
            {this.state.isChunkError
              ? '새 버전이 배포되어 화면을 불러오지 못했어요'
              : '화면을 표시하는 중 문제가 발생했어요'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#6E6257] sm:text-sm">
            {this.state.isChunkError
              ? '새로고침하시면 최신 화면으로 바로 복구됩니다.'
              : '일시적인 오류일 수 있습니다. 페이지를 새로고침하거나 홈으로 이동해 주세요.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2B2520] px-5 py-2.5 text-xs font-semibold text-[#FAF8F3] transition-colors hover:bg-[#4F7253] sm:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>새로고침</span>
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD4C4] bg-[#FAF8F3] px-5 py-2.5 text-xs font-semibold text-[#2B2520] transition-colors hover:border-[#2B2520] sm:text-sm"
            >
              <Home className="h-3.5 w-3.5" />
              <span>홈으로 이동</span>
            </a>
          </div>
        </div>
      </div>
    );
  }
}
