import { type FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Lock, Terminal } from 'lucide-react';
import { useAuth } from '../../hooks/AuthContext';
import { authApi } from '../../api/authApi';
import { extractApiError } from '../../api/client';
import { PageMeta } from '../../components/common/PageMeta';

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
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <PageMeta title="관리자 로그인" />
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Terminal className="h-5 w-5" />
          </span>
          <h1 className="mt-3 text-xl font-bold text-slate-900">관리자 로그인</h1>
          <p className="mt-1 text-xs text-slate-500">BW.lab 콘텐츠 및 포트폴리오 관리</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-username" className="block text-xs font-semibold text-slate-700">
              아이디
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              placeholder="admin"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
              비밀번호
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {submitting ? '로그인 중...' : '로그인'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link to="/" className="text-xs text-slate-500 hover:text-slate-900">
            ← 공개 사이트로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
