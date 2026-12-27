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
        <div className="bg-notebook-dots flex min-h-screen flex-col items-center justify-center bg-[#FAF8F3] px-4 text-center text-[#2B2520]">
          <div className="relative flex h-24 w-24 items-center justify-center">
            <span
              aria-hidden="true"
              className="animate-lumo-aura pointer-events-none absolute inset-0 rounded-full bg-[#F4C553]/35 blur-2xl"
            />
            <img
              src={BUDDIES.lumo.sprites.active}
              alt="새 화면을 데려오는 lumo"
              className="animate-buddy-float relative h-20 w-20 object-contain drop-shadow-[0_6px_12px_rgba(244,197,83,0.35)]"
              draggable={false}
            />
          </div>
          <p className="mt-3 font-display text-base font-extrabold text-[#2B2520]">
            새 버전이 올라와서 화면을 새로 불러오고 있어요 ✨
          </p>
          <p className="mt-1 text-xs text-[#6E6257]">잠시만 기다려 주세요!</p>
        </div>
      );
    }

    return (
      <div className="bg-notebook-dots flex min-h-screen items-center justify-center bg-[#FAF8F3] px-4 py-16 text-[#2B2520]">
        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white p-7 text-center shadow-[0_22px_48px_-22px_rgba(43,37,32,0.24)] sm:p-8">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-[#EEF4EF] blur-2xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-[#FCEEE9] blur-2xl"
          />

          <div className="relative mx-auto flex h-28 w-fit items-end justify-center gap-3">
            <div className="relative flex flex-col items-center">
              <span
                aria-hidden="true"
                className="animate-shadow-waddle pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-[#2B2520]/18 blur-[2px]"
              />
              <img
                src={BUDDIES.buggy.sprites.active}
                alt="원인을 점검 중인 buggy"
                className="animate-buddy-waddle relative z-10 h-22 w-22 object-contain drop-shadow-[0_6px_10px_rgba(64,48,34,0.16)]"
                draggable={false}
              />
            </div>
            <div className="relative flex flex-col items-center">
              <span
                aria-hidden="true"
                className="animate-shadow-hop pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-12 -translate-x-1/2 rounded-full bg-[#2B2520]/18 blur-[2px]"
              />
              <img
                src={BUDDIES.pip.sprites.active}
                alt="복구를 준비하는 pip"
                className="animate-buddy-hop relative z-10 h-18 w-18 object-contain drop-shadow-[0_6px_10px_rgba(64,48,34,0.15)]"
                draggable={false}
              />
            </div>
          </div>

          <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-0.5 text-[11px] font-bold text-[#B84734]">
            {this.state.isChunkError
              ? '“새 버전 배포를 감지했어요! 바로 새로고침해 볼까요?”'
              : '“앗, 화면이 살짝 꼬였어요! buggy랑 pip이 바로 복구할게요!”'}
          </p>

          <p className="relative mt-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-[#8C7E71]">
            {this.state.isChunkError ? 'App Update Detected' : 'Unexpected Render Error'}
          </p>
          <h1 className="relative mt-1 font-display text-xl font-extrabold text-[#2B2520]">
            {this.state.isChunkError
              ? '새 버전이 배포되어 화면을 불러오지 못했어요'
              : '화면을 표시하는 중 문제가 발생했어요'}
          </h1>
          <p className="relative mt-2 text-xs leading-relaxed text-[#6E6257] sm:text-sm">
            {this.state.isChunkError
              ? '새로고침하시면 최신 화면으로 바로 복구됩니다.'
              : '일시적인 오류일 수 있어요. 페이지를 새로고침하거나 홈으로 이동해 주세요.'}
          </p>
          <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2.5">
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
