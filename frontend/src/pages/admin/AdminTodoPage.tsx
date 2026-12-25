import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckSquare,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { extractApiError } from '../../api/client';
import type { ErrorResponse, TodoItem, TodoPriority } from '../../types/api';
import { PageMeta } from '../../components/common/PageMeta';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { LoadingView } from '../../components/common/StateViews';
import { getLocalToday } from '../../utils/dateUtils';

type TodoFilter = 'ALL' | 'OPEN' | 'DONE';

const PRIORITY_META: Record<TodoPriority, { label: string; badgeClass: string }> = {
  HIGH: { label: '높음', badgeClass: 'bg-[#FCEEE9] text-[#B84734] border-[#F3C8BC]' },
  MEDIUM: { label: '보통', badgeClass: 'bg-[#FBF4E2] text-[#8E6914] border-[#EAD59B]' },
  LOW: { label: '낮음', badgeClass: 'bg-[#EEF4EF] text-[#3F6B46] border-[#C5DBC8]' },
};

function getDueBadge(dueDate: string | null, done: boolean, today: string): { label: string; className: string } | null {
  if (!dueDate) return null;
  if (done) {
    return { label: dueDate, className: 'bg-[#F4EFE6] text-[#8C7E71]' };
  }
  const todayMs = new Date(`${today}T00:00:00`).getTime();
  const dueMs = new Date(`${dueDate}T00:00:00`).getTime();
  const diffDays = Math.round((dueMs - todayMs) / 86_400_000);
  if (diffDays < 0) {
    return { label: `${dueDate} (D+${Math.abs(diffDays)} 지연)`, className: 'bg-[#FCEEE9] text-[#B84734]' };
  }
  if (diffDays === 0) {
    return { label: `${dueDate} (오늘 마감)`, className: 'bg-[#FBF4E2] text-[#8E6914]' };
  }
  return { label: `${dueDate} (D-${diffDays})`, className: 'bg-[#F4EFE6] text-[#62574D]' };
}

export function AdminTodoPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialNavState = location.state as { selectTodoId?: number; newDueDate?: string } | null;
  const pendingSelectTodoIdRef = useRef<number | null>(initialNavState?.selectTodoId ?? null);
  const today = getLocalToday();
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TodoFilter>('ALL');
  const [error, setError] = useState<ErrorResponse | null>(null);

  // Quick-add form
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState(() => initialNavState?.newDueDate ?? '');
  const [newPriority, setNewPriority] = useState<TodoPriority>('MEDIUM');
  const [creating, setCreating] = useState(false);

  // Edit modal
  const [editTarget, setEditTarget] = useState<TodoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<TodoPriority>('MEDIUM');
  const [editDone, setEditDone] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [editError, setEditError] = useState<ErrorResponse | null>(null);

  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TodoItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<ErrorResponse | null>(null);
  const fetchSeqRef = useRef(0);

  const fetchTodos = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setError(null);
    try {
      const data = await adminApi.getTodos();
      if (seq !== fetchSeqRef.current) return;
      setTodos(data);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      setError(extractApiError(err));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchTodos();
  }, [fetchTodos]);

  // 캘린더에서 특정 TODO를 클릭해 넘어온 경우 해당 항목 상세/수정 모달을 바로 열어줌
  useEffect(() => {
    const targetId = pendingSelectTodoIdRef.current;
    if (targetId === null || loading) return;
    const matched = todos.find((item) => item.id === targetId);
    pendingSelectTodoIdRef.current = null;
    navigate(location.pathname, { replace: true, state: null });
    if (matched) {
      setFilter('ALL');
      setEditTarget(matched);
      setEditTitle(matched.title);
      setEditDueDate(matched.dueDate || '');
      setEditPriority(matched.priority);
      setEditDone(matched.done);
      setEditError(null);
    }
  }, [todos, loading, navigate, location.pathname]);

  useEffect(() => {
    if (initialNavState?.newDueDate && !initialNavState?.selectTodoId) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialNavState?.newDueDate, initialNavState?.selectTodoId, navigate, location.pathname]);

  const stats = useMemo(() => {
    const open = todos.filter((t) => !t.done);
    const doneCount = todos.length - open.length;
    const dueToday = open.filter((t) => t.dueDate === today).length;
    const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < today).length;
    return { openCount: open.length, doneCount, dueToday, overdue };
  }, [todos, today]);

  const filteredTodos = useMemo(() => {
    if (filter === 'OPEN') return todos.filter((t) => !t.done);
    if (filter === 'DONE') return todos.filter((t) => t.done);
    return todos;
  }, [todos, filter]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await adminApi.createTodo({
        title: newTitle.trim(),
        dueDate: newDueDate || null,
        priority: newPriority,
      });
      setNewTitle('');
      setNewDueDate('');
      setNewPriority('MEDIUM');
      await fetchTodos();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (item: TodoItem) => {
    setTogglingId(item.id);
    setError(null);
    try {
      await adminApi.toggleTodo(item.id, !item.done);
      await fetchTodos();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const openEditModal = (item: TodoItem) => {
    setEditTarget(item);
    setEditTitle(item.title);
    setEditDueDate(item.dueDate || '');
    setEditPriority(item.priority);
    setEditDone(item.done);
    setEditError(null);
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editTitle.trim()) return;
    setUpdating(true);
    setEditError(null);
    try {
      await adminApi.updateTodo(editTarget.id, {
        title: editTitle.trim(),
        dueDate: editDueDate || null,
        priority: editPriority,
        done: editDone,
      });
      setEditTarget(null);
      await fetchTodos();
    } catch (err) {
      setEditError(extractApiError(err));
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await adminApi.deleteTodo(deleteTarget.id);
      setDeleteTarget(null);
      await fetchTodos();
    } catch (err) {
      setDeleteError(extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageMeta title="개인 할 일 (TODO)" />

      {/* Header */}
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E06D53]">
          Personal Studio · Checklist
        </p>
        <h1 className="font-display text-2xl font-extrabold text-[#2B2520]">할 일 (TODO)</h1>
        <p className="mt-0.5 text-xs text-[#7A6E63]">
          미완료 항목이 마감일·우선순위 순으로 먼저 정리됩니다.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-3xl border border-[#E8DFD3] bg-white p-4">
          <p className="text-[11px] font-semibold text-[#8C7E71]">진행 중</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#2B2520]">{stats.openCount}</p>
        </div>
        <div className="rounded-3xl border border-[#EAD59B] bg-[#FBF4E2]/70 p-4">
          <p className="text-[11px] font-semibold text-[#8E6914]">오늘 마감</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#8E6914]">{stats.dueToday}</p>
        </div>
        <div className="rounded-3xl border border-[#F3C8BC] bg-[#FCEEE9]/70 p-4">
          <p className="text-[11px] font-semibold text-[#B84734]">지연</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#B84734]">{stats.overdue}</p>
        </div>
        <div className="rounded-3xl border border-[#C5DBC8] bg-[#EEF4EF]/70 p-4">
          <p className="text-[11px] font-semibold text-[#3F6B46]">완료</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#3F6B46]">{stats.doneCount}</p>
        </div>
      </div>

      {/* Quick-Add Bar */}
      <form
        onSubmit={handleCreate}
        className="rounded-3xl border border-[#E8DFD3] bg-white p-4 shadow-[0_10px_28px_-16px_rgba(64,48,34,0.12)]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            required
            maxLength={200}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="새 할 일을 입력하고 Enter를 누르세요... (예: 집 서버 UFW 443 적용)"
            className="flex-1 rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3]/70 px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:bg-white focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TodoPriority)}
              aria-label="우선순위"
              className="rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-2.5 text-xs font-semibold text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
            >
              <option value="HIGH">우선순위: 높음</option>
              <option value="MEDIUM">우선순위: 보통</option>
              <option value="LOW">우선순위: 낮음</option>
            </select>
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              aria-label="마감일"
              className="rounded-2xl border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-2 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-[#2B2520] px-4 py-2.5 text-xs font-semibold text-[#FAF7F2] transition-colors hover:bg-[#E06D53] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              추가
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-4 text-xs text-[#B84734]">
          <p className="font-bold">{error.message}</p>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { key: 'ALL', label: `전체 (${todos.length})` },
            { key: 'OPEN', label: `진행 중 (${stats.openCount})` },
            { key: 'DONE', label: `완료됨 (${stats.doneCount})` },
          ] as Array<{ key: TodoFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.key
                ? 'bg-[#2B2520] text-[#FAF7F2]'
                : 'border border-[#E2D6C5] bg-white text-[#62574D] hover:bg-[#EFE7DA]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Todo List */}
      {loading ? (
        <LoadingView label="할 일 목록 불러오는 중..." />
      ) : filteredTodos.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#DFD4C4] bg-white/80 px-5 py-10 text-center">
          <CheckSquare className="mx-auto h-7 w-7 text-[#C4B7A6]" />
          <p className="mt-2 text-sm font-semibold text-[#62574D]">표시할 할 일이 없습니다.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTodos.map((item) => {
            const pMeta = PRIORITY_META[item.priority];
            const dueBadge = getDueBadge(item.dueDate, item.done, today);
            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 rounded-3xl border p-4 transition-all sm:flex-row sm:items-center ${
                  item.done
                    ? 'border-[#ECE4D8] bg-[#FAF8F3]/80 opacity-80'
                    : 'border-[#E8DFD3] bg-white shadow-[0_6px_20px_-14px_rgba(64,48,34,0.14)]'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    disabled={togglingId === item.id}
                    onClick={() => void handleToggle(item)}
                    aria-label={item.done ? '미완료로 변경' : '완료 표시'}
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      item.done
                        ? 'border-[#5B8A68] bg-[#5B8A68] text-white'
                        : 'border-[#CFC2B0] bg-[#FAF8F3] text-transparent hover:border-[#5B8A68]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <div className="min-w-0 space-y-1">
                    <p
                      className={`text-sm font-bold ${
                        item.done ? 'text-[#8C7E71] line-through' : 'text-[#2B2520]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${pMeta.badgeClass}`}
                      >
                        {pMeta.label}
                      </span>
                      {dueBadge && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${dueBadge.className}`}
                        >
                          <Calendar className="h-3 w-3" />
                          {dueBadge.label}
                        </span>
                      )}
                      {item.done && item.doneAt && (
                        <span className="font-mono text-[10.5px] text-[#8C7E71]">
                          완료: {item.doneAt.replace('T', ' ').slice(0, 16)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2D6C5] bg-[#FAF8F3] px-3 py-1.5 text-xs font-semibold text-[#4A4038] hover:bg-[#EFE7DA]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(item);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F3C8BC] bg-[#FCEEE9] px-3 py-1.5 text-xs font-semibold text-[#B84734] hover:bg-[#F8DDD4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    삭제
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2520]/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleUpdate}
            className="w-full max-w-md space-y-4 rounded-3xl border border-[#E8DFD3] bg-[#FAF8F3] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[#2B2520]">할 일 수정</h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-full p-1 text-[#8C7E71] hover:bg-[#EFE7DA] hover:text-[#2B2520]"
                aria-label="닫기"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-3 text-xs text-[#B84734]">
                <p className="font-bold">{editError.message}</p>
                {editError.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-4">
                    {editError.errors.map((fe, idx) => (
                      <li key={idx}>{fe.reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#4A4038]">제목 *</label>
              <input
                type="text"
                required
                maxLength={200}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3.5 py-2.5 text-sm text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A4038]">우선순위</label>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as TodoPriority)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-xs font-semibold text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                >
                  <option value="HIGH">높음</option>
                  <option value="MEDIUM">보통</option>
                  <option value="LOW">낮음</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A4038]">마감일</label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[#E2D6C5] bg-white px-3 py-2 text-xs text-[#2B2520] focus:border-[#7A9E7E] focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4A4038]">
              <input
                type="checkbox"
                checked={editDone}
                onChange={(e) => setEditDone(e.target.checked)}
                className="h-4 w-4 rounded border-[#D4C6B4] accent-[#5B8A68]"
              />
              완료됨
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={updating}
                onClick={() => setEditTarget(null)}
                className="rounded-full border border-[#E2D6C5] bg-white px-4 py-2 text-xs font-semibold text-[#4A4038] hover:bg-[#EFE7DA]"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={updating}
                className="rounded-full bg-[#2B2520] px-5 py-2 text-xs font-semibold text-white hover:bg-[#5B8A68] disabled:opacity-50"
              >
                {updating ? '저장 중...' : '수정 저장'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="할 일을 삭제할까요?"
        description={deleteTarget ? `"${deleteTarget.title}" 항목이 삭제됩니다.` : undefined}
        confirmLabel="삭제"
        danger
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          setDeleteError(null);
          setDeleteTarget(null);
        }}
      >
        {deleteError && (
          <div className="rounded-2xl border border-[#F3C8BC] bg-[#FCEEE9] p-3 text-xs font-semibold text-[#B84734]">
            {deleteError.message}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
