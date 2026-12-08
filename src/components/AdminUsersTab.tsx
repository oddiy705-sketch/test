'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Ban,
  CheckCircle2,
  PauseCircle,
  CalendarClock,
  Shield,
  Loader2,
  X,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AppUser } from '@/types';

interface AdminUsersTabProps {
  currentUserId: string;
}

export function AdminUsersTab({ currentUserId }: AdminUsersTabProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Subscription modal state
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [subDateInput, setSubDateInput] = useState('');

  const loadUsers = useCallback(async (q = '') => {
    setLoading(true);
    setError(null);
    try {
      const url = q
        ? `/api/admin/users?search=${encodeURIComponent(q)}`
        : '/api/admin/users';
      const data = await apiFetch<{ users: AppUser[] }>(url);
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers(search);
    }, 250);
    return () => clearTimeout(t);
  }, [search, loadUsers]);

  const updateUser = async (
    userId: string,
    payload: Partial<{
      is_banned: boolean;
      is_active: boolean;
      subscription_expires_at: string | null;
      role: 'admin' | 'user';
      approval_status: 'pending' | 'approved' | 'rejected';
    }>
  ) => {
    setBusyId(userId);
    setError(null);
    try {
      const data = await apiFetch<{ user: AppUser }>(
        `/api/admin/users/${userId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? data.user : u))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yangilashda xatolik');
    } finally {
      setBusyId(null);
    }
  };

  const openSubModal = (user: AppUser) => {
    setEditingUser(user);
    if (user.subscription_expires_at) {
      const d = new Date(user.subscription_expires_at);
      // Format to YYYY-MM-DDTHH:mm for datetime-local
      const pad = (n: number) => String(n).padStart(2, '0');
      const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
        d.getDate()
      )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      setSubDateInput(formatted);
    } else {
      const d = new Date(Date.now() + 30 * 86400 * 1000);
      const pad = (n: number) => String(n).padStart(2, '0');
      setSubDateInput(
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
          d.getHours()
        )}:${pad(d.getMinutes())}`
      );
    }
  };

  const applyQuickDays = (days: number) => {
    const base =
      editingUser?.subscription_expires_at &&
      new Date(editingUser.subscription_expires_at).getTime() > Date.now()
        ? new Date(editingUser.subscription_expires_at).getTime()
        : Date.now();
    const next = new Date(base + days * 86400 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    setSubDateInput(
      `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(
        next.getDate()
      )}T${pad(next.getHours())}:${pad(next.getMinutes())}`
    );
  };

  const saveSubscription = async (clear = false) => {
    if (!editingUser) return;
    const iso = clear
      ? null
      : subDateInput
      ? new Date(subDateInput).toISOString()
      : null;
    await updateUser(editingUser.id, { subscription_expires_at: iso });
    setEditingUser(null);
  };

  const isSubActive = (u: AppUser) =>
    Boolean(
      u.subscription_expires_at &&
        new Date(u.subscription_expires_at).getTime() > Date.now()
    );

  return (
    <div className="space-y-4 pb-20">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ism yoki @username boʼyicha qidirish..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-500"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          Foydalanuvchilar topilmadi.
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const subOk = isSubActive(u);
            const isSelf = u.id === currentUserId;
            const isBusy = busyId === u.id;

            return (
              <div
                key={u.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm truncate">
                        {u.first_name} {u.last_name || ''}
                      </span>
                      {u.role === 'admin' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 px-2 py-0.5 text-[11px] font-semibold">
                          <Shield className="w-3 h-3" /> Admin
                        </span>
                      )}
                      {u.is_banned && (
                        <span className="rounded-full bg-red-500/15 text-red-600 dark:text-red-400 px-2 py-0.5 text-[11px] font-semibold">
                          Ban
                        </span>
                      )}
                      {u.role !== 'admin' && u.approval_status === 'pending' && (
                        <span className="rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 px-2 py-0.5 text-[11px] font-semibold">
                          Tasdiq kutilmoqda
                        </span>
                      )}
                      {u.role !== 'admin' && u.approval_status === 'rejected' && (
                        <span className="rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-[11px] font-semibold">
                          Rad etilgan
                        </span>
                      )}
                      {!u.is_active && (
                        <span className="rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[11px] font-semibold">
                          Nofaol
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {u.username ? `@${u.username}` : 'username yoʼq'}
                      {u.phone_number ? ` • ${u.phone_number}` : ''} • ID:{' '}
                      {u.telegram_id}
                    </p>
                  </div>
                </div>

                {/* Subscription info */}
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <span className="text-slate-500">Obuna muddati:</span>
                  {u.role === 'admin' ? (
                    <span className="font-medium text-purple-600 dark:text-purple-400">
                      Cheksiz (Admin)
                    </span>
                  ) : u.subscription_expires_at ? (
                    <span
                      className={`font-semibold ${
                        subOk
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-orange-600 dark:text-orange-400'
                      }`}
                    >
                      {new Date(u.subscription_expires_at).toLocaleString(
                        'uz-UZ',
                        {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}{' '}
                      {!subOk && '(Tugagan)'}
                    </span>
                  ) : (
                    <span className="text-slate-400">Belgilanmagan</span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {u.role !== 'admin' && u.approval_status !== 'approved' && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, {
                          approval_status: 'approved',
                          is_active: true,
                          subscription_expires_at:
                            u.subscription_expires_at ||
                            new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ruxsat berish
                    </button>
                  )}

                  {u.role !== 'admin' && u.approval_status === 'pending' && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, { approval_status: 'rejected' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 px-3 py-1.5 text-xs font-medium hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Rad etish
                    </button>
                  )}

                  <button
                    disabled={isBusy}
                    onClick={() => openSubModal(u)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white px-3 py-1.5 text-xs font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Obuna vaqti
                  </button>

                  <button
                    disabled={isBusy}
                    onClick={() =>
                      updateUser(u.id, { is_active: !u.is_active })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border disabled:opacity-50 cursor-pointer ${
                      u.is_active
                        ? 'border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
                        : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                  >
                    {u.is_active ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" /> Nofaol qilish
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Faollashtirish
                      </>
                    )}
                  </button>

                  {!isSelf && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, { is_banned: !u.is_banned })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium border disabled:opacity-50 cursor-pointer ${
                        u.is_banned
                          ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                          : 'border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {u.is_banned ? 'Bandan chiqarish' : 'Ban qilish'}
                    </button>
                  )}

                  {!isSelf && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, {
                          role: u.role === 'admin' ? 'user' : 'admin',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      {u.role === 'admin' ? 'User qilish' : 'Admin qilish'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subscription Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Obuna vaqtini belgilash</h3>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Foydalanuvchi:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {editingUser.first_name} {editingUser.last_name || ''}
              </span>
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[7, 30, 90].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => applyQuickDays(days)}
                  className="rounded-lg border border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 py-2 text-xs font-semibold hover:bg-blue-500/20 cursor-pointer"
                >
                  +{days} kun
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Tugash sanasi va vaqti
              </label>
              <input
                type="datetime-local"
                value={subDateInput}
                onChange={(e) => setSubDateInput(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => saveSubscription(true)}
                className="rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 px-3 py-2.5 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => saveSubscription(false)}
                className="flex-1 rounded-xl bg-blue-600 text-white py-2.5 text-xs font-semibold hover:bg-blue-700 cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
