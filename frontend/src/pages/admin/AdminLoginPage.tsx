import { type FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { authApi } from '../../api/authApi';
import { extractApiError } from '../../api/client';
import { ADMIN_BUDDY } from '../../content/buddies';
import { PageMeta } from '../../components/common/PageMeta';
import { TinyBugTrioIcon } from '../../components/common/TinyBugTrioIcon';

export function AdminLoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void authApi.ensureCsrf().catch(() => {});
  }, []);

  if (!loading && user) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/admin', { replace: true });
    } catch (err) {
      const apiErr = extractApiError(err);
      setErrorMsg(apiErr.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-notebook-dots flex min-h-screen flex-col items-center justify-center bg-[#FAF8F3] px-4 py-12 text-[#2B2520]">
      <PageMeta title="관리자 로그인" />

      <div className="w-full max-w-md rounded-3xl border border-[#E8DFD3] bg-white p-7 shadow-[0_20px_48px_-24px_rgba(64,48,34,0.22)] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3] shadow-2xs">
              <TinyBugTrioIcon className="h-10 w-10" />
            </span>
          </div>

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#CEE0D0] bg-[#EEF4EF] px-3 py-0.5 font-mono text-[11px] font-semibold text-[#4F7253]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7A9E7E]" />
            BW.lab · Studio Admin
          </span>

          <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-[#2B2520]">
            연구실 관리자 로그인
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#6E6257]">
            IT Lab 기술 문서, 프로젝트, 프로필 및 이미지를 관리합니다.
          </p>
        </div>

        {/* Friendly Private Admin Pomeranian (Louis / 루이) Status Strip */}
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#D6D1EC] bg-[#F1EFF9]/75 px-3.5 py-2.5">
          <img
            src={ADMIN_BUDDY.sprites.avatar}
            alt={ADMIN_BUDDY.displayName}
            className="animate-louis-breathe h-11 w-11 shrink-0 rounded-full border-2 border-[#D6D1EC] bg-white shadow-2xs"
            draggable={false}
          />
          <div className="min-w-0">
            <span className="inline-block font-mono text-[10px] font-bold uppercase tracking-wider text-[#564E85]">
              {ADMIN_BUDDY.displayName}
            </span>
            <p className="text-xs leading-snug text-[#4E466E]">
              {ADMIN_BUDDY.loginLine}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-username" className="block text-xs font-semibold text-[#4A4038]">
              아이디
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-4 py-2.5 text-sm text-[#2B2520] placeholder:text-[#9B8E80] transition-colors focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
              placeholder="admin"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-[#4A4038]">
              비밀번호
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/60 px-4 py-2.5 text-sm text-[#2B2520] placeholder:text-[#9B8E80] transition-colors focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] px-4 py-2.5 text-xs font-semibold text-[#B84734]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2B2520] px-5 py-3 text-sm font-semibold text-[#FAF7F2] shadow-xs transition-colors hover:bg-[#5B8A68] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {submitting ? '로그인 중...' : '로그인'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6257] transition-colors hover:text-[#2B2520]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            공개 사이트로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
