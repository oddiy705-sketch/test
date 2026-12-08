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
  Phone,
  Users,
  Trash2,
  Folder,
} from 'lucide-react';
import { apiFetch, openTelegramProfile } from '@/lib/api-client';
import type { AppUser, QuizFolder, UserRole } from '@/types';

interface AdminUsersTabProps {
  currentUserId: string;
  currentUserRole?: UserRole;
  onDataChange?: () => void;
}

type UserFilter = 'all' | 'admins' | 'pending' | 'rejected' | 'active' | 'inactive' | 'banned';

export function AdminUsersTab({
  currentUserId,
  currentUserRole = 'admin',
  onDataChange,
}: AdminUsersTabProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  // Subscription modal state
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [subDateInput, setSubDateInput] = useState('');

  // Folder assignment & approval modal state
  const [folders, setFolders] = useState<QuizFolder[]>([]);
  const [folderModalUser, setFolderModalUser] = useState<AppUser | null>(null);
  const [folderModalApprove, setFolderModalApprove] = useState(false);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);

  const loadUsers = useCallback(async (q = '') => {
    setLoading(true);
    setError(null);
    try {
      const url = q
        ? `/api/admin/users?search=${encodeURIComponent(q)}`
        : '/api/admin/users';
      const [uData, fData] = await Promise.all([
        apiFetch<{ users: AppUser[] }>(url),
        apiFetch<{ folders: QuizFolder[] }>('/api/admin/folders'),
      ]);
      setUsers(uData.users);
      setFolders(fData.folders);
      setNowMs(Date.now());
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
      folder_ids: string[];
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
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yangilashda xatolik');
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (userId: string) => {
    if (
      !confirm(
        'Haqiqatan ham bu foydalanuvchini oʼchirmoqchimisiz? Oʼchirilgan foydalanuvchi nofaol holatga oʼtkaziladi.'
      )
    ) {
      return;
    }
    setBusyId(userId);
    setError(null);
    try {
      const data = await apiFetch<{ user: AppUser }>(
        `/api/admin/users/${userId}`,
        { method: 'DELETE' }
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? data.user : u))
      );
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oʼchirishda xatolik');
    } finally {
      setBusyId(null);
    }
  };

  const openFolderModal = (user: AppUser, isApproving = false) => {
    setFolderModalUser(user);
    setFolderModalApprove(isApproving);
    setSelectedFolderIds(user.folder_ids || []);
  };

  const toggleFolderSelection = (fid: string) => {
    setSelectedFolderIds((prev) =>
      prev.includes(fid) ? prev.filter((id) => id !== fid) : [...prev, fid]
    );
  };

  const saveFolderModal = async () => {
    if (!folderModalUser) return;
    if (folderModalApprove) {
      await updateUser(folderModalUser.id, {
        approval_status: 'approved',
        is_active: true,
        subscription_expires_at:
          folderModalUser.subscription_expires_at ||
          new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
        folder_ids: selectedFolderIds,
      });
    } else {
      await updateUser(folderModalUser.id, {
        folder_ids: selectedFolderIds,
      });
    }
    setFolderModalUser(null);
  };

  const openSubModal = (user: AppUser) => {
    setEditingUser(user);
    const d = user.subscription_expires_at
      ? new Date(user.subscription_expires_at)
      : new Date(Date.now() + 30 * 86400 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    setSubDateInput(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
        d.getHours()
      )}:${pad(d.getMinutes())}`
    );
  };

  const applyQuickDays = (days: number) => {
    const base =
      editingUser?.subscription_expires_at &&
      new Date(editingUser.subscription_expires_at).getTime() > nowMs
        ? new Date(editingUser.subscription_expires_at).getTime()
        : nowMs;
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
        new Date(u.subscription_expires_at).getTime() > nowMs
    );

  const pendingCount = users.filter(
    (u) => u.role !== 'admin' && u.approval_status === 'pending'
  ).length;

  const rejectedCount = users.filter(
    (u) => u.role !== 'admin' && u.approval_status === 'rejected'
  ).length;

  const isSuperadmin = currentUserRole === 'superadmin';
  const adminsCount = users.filter((u) => u.role === 'admin').length;

  const filteredUsers = users.filter((u) => {
    if (filter === 'admins') return u.role === 'admin';
    if (filter === 'pending')
      return u.role !== 'admin' && u.approval_status === 'pending';
    if (filter === 'rejected')
      return u.role !== 'admin' && u.approval_status === 'rejected';
    if (filter === 'active')
      return !u.is_banned && u.is_active && (u.role === 'admin' || isSubActive(u));
    if (filter === 'inactive') return !u.is_active;
    if (filter === 'banned') return u.is_banned;
    return true;
  });

  const filterChips: { id: UserFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'Barchasi', count: users.length },
    ...(isSuperadmin
      ? [{ id: 'admins' as const, label: 'Adminlar', count: adminsCount }]
      : []),
    { id: 'pending', label: 'Kutilmoqda', count: pendingCount },
    { id: 'rejected', label: 'Rad etilganlar', count: rejectedCount },
    { id: 'active', label: 'Faol' },
    { id: 'inactive', label: 'Nofaol' },
    { id: 'banned', label: 'Bloklangan' },
  ];

  return (
    <div className="space-y-4 pb-24">
      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ism, @username yoki telefon raqam..."
          className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 pl-10 pr-4 py-3 text-sm outline-none focus:border-indigo-500 shadow-sm"
        />
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {filterChips.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              onClick={() => setFilter(chip.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {chip.label}
              {chip.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {chip.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-2">
          <Users className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm text-slate-500">Foydalanuvchilar topilmadi.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => {
            const subOk = isSubActive(u);
            const isSelf = u.id === currentUserId;
            const isBusy = busyId === u.id;
            const daysLeft = u.subscription_expires_at
              ? Math.max(
                  0,
                  Math.ceil(
                    (new Date(u.subscription_expires_at).getTime() - nowMs) /
                      86400000
                  )
                )
              : 0;

            return (
              <div
                key={u.id}
                className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                      {u.first_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-sm truncate">
                          {u.first_name} {u.last_name || ''}
                        </span>
                        {u.role === 'admin' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 px-2 py-0.5 text-[10px] font-bold">
                            <Shield className="w-3 h-3" /> Admin
                          </span>
                        )}
                        {u.is_banned && (
                          <span className="rounded-full bg-red-500/15 text-red-600 dark:text-red-400 px-2 py-0.5 text-[10px] font-bold">
                            Ban
                          </span>
                        )}
                        {u.role !== 'admin' && u.approval_status === 'pending' && (
                          <span className="rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 text-[10px] font-bold">
                            Kutilmoqda
                          </span>
                        )}
                        {u.role !== 'admin' && u.approval_status === 'rejected' && (
                          <span className="rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-[10px] font-bold">
                            Rad etilgan
                          </span>
                        )}
                        {!u.is_active && (
                          <span className="rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-[10px] font-bold">
                            Nofaol
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                        {u.username ? (
                          <button
                            type="button"
                            onClick={() =>
                              openTelegramProfile(`https://t.me/${u.username}`)
                            }
                            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer"
                          >
                            @{u.username}
                          </button>
                        ) : (
                          <span>ID: {u.telegram_id}</span>
                        )}
                        {u.phone_number && (
                          <button
                            type="button"
                            onClick={() =>
                              openTelegramProfile(
                                u.username
                                  ? `https://t.me/${u.username}`
                                  : `https://t.me/${u.phone_number}`
                              )
                            }
                            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer"
                          >
                            <Phone className="w-3 h-3" />
                            {u.phone_number}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subscription info */}
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">Obuna holati:</span>
                  {u.role === 'admin' ? (
                    <span className="font-semibold text-purple-600 dark:text-purple-400">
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
                      {new Date(u.subscription_expires_at).toLocaleDateString(
                        'uz-UZ',
                        { year: 'numeric', month: 'short', day: 'numeric' }
                      )}{' '}
                      {subOk ? `(${daysLeft} kun)` : '(Tugagan)'}
                    </span>
                  ) : (
                    <span className="text-slate-400">Belgilanmagan</span>
                  )}
                </div>

                {/* Assigned folders */}
                {u.role === 'user' && folders.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(u.folder_ids || []).length === 0 ? (
                      <span className="text-[11px] text-slate-400">
                        📁 Papka biriktirilmagan (faqat papkasiz testlar)
                      </span>
                    ) : (
                      (u.folder_ids || []).map((fid) => {
                        const f = folders.find((fl) => fl.id === fid);
                        if (!f) return null;
                        return (
                          <span
                            key={fid}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <Folder className="w-3 h-3" /> {f.name}
                          </span>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {u.role !== 'admin' && u.approval_status !== 'approved' && (
                    <button
                      disabled={isBusy}
                      onClick={() => {
                        if (folders.length > 0) {
                          openFolderModal(u, true);
                        } else {
                          updateUser(u.id, {
                            approval_status: 'approved',
                            is_active: true,
                            subscription_expires_at:
                              u.subscription_expires_at ||
                              new Date(
                                Date.now() + 30 * 86400 * 1000
                              ).toISOString(),
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Ruxsat berish
                    </button>
                  )}

                  {u.role === 'user' && folders.length > 0 && (
                    <button
                      disabled={isBusy}
                      onClick={() => openFolderModal(u, false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 text-xs font-semibold hover:bg-indigo-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <Folder className="w-3.5 h-3.5" /> Papkalar
                    </button>
                  )}

                  {u.role !== 'admin' && u.approval_status === 'pending' && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, { approval_status: 'rejected' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/10 disabled:opacity-50 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Rad etish
                    </button>
                  )}

                  <button
                    disabled={isBusy}
                    onClick={() => openSubModal(u)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    Obuna vaqti
                  </button>

                  <button
                    disabled={isBusy}
                    onClick={() =>
                      updateUser(u.id, { is_active: !u.is_active })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border disabled:opacity-50 cursor-pointer ${
                      u.is_active
                        ? 'border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
                        : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                  >
                    {u.is_active ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" /> Nofaol
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Faol
                      </>
                    )}
                  </button>

                  {!isSelf && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, { is_banned: !u.is_banned })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border disabled:opacity-50 cursor-pointer ${
                        u.is_banned
                          ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                          : 'border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10'
                      }`}
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {u.is_banned ? 'Bandan ochish' : 'Ban'}
                    </button>
                  )}

                  {!isSelf && isSuperadmin && (
                    <button
                      disabled={isBusy}
                      onClick={() =>
                        updateUser(u.id, {
                          role: u.role === 'admin' ? 'user' : 'admin',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      {u.role === 'admin' ? 'User' : 'Admin'}
                    </button>
                  )}

                  {!isSelf && u.is_active && (
                    <button
                      disabled={isBusy}
                      onClick={() => deleteUser(u.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Oʼchirish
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Obuna vaqtini belgilash</h3>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Oʼquvchi:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {editingUser.first_name} {editingUser.last_name || ''}
              </span>
            </p>

            <div className="grid grid-cols-5 gap-1.5">
              {[
                { days: 1, label: '+1 k' },
                { days: 7, label: '+7 k' },
                { days: 30, label: '+1 oy' },
                { days: 90, label: '+3 oy' },
                { days: 120, label: '+4 oy' },
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => applyQuickDays(preset.days)}
                  className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 py-2 text-xs font-bold hover:bg-indigo-500/20 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Tugash sanasi va vaqti
              </label>
              <input
                type="datetime-local"
                value={subDateInput}
                onChange={(e) => setSubDateInput(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => saveSubscription(true)}
                className="rounded-2xl border border-red-500/30 text-red-600 dark:text-red-400 px-3.5 py-2.5 text-xs font-bold hover:bg-red-500/10 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => saveSubscription(false)}
                className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-2.5 text-xs font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Folder Assignment & Approval Modal */}
      {folderModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                {folderModalApprove
                  ? 'Ruxsat berish va papka tanlash'
                  : 'Oʼquvchi papkalari'}
              </h3>
              <button
                onClick={() => setFolderModalUser(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Oʼquvchi:{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {folderModalUser.first_name} {folderModalUser.last_name || ''}
              </span>
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {folders.map((f) => {
                const checked = selectedFolderIds.includes(f.id);
                return (
                  <label
                    key={f.id}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-sm cursor-pointer transition ${
                      checked
                        ? 'border-indigo-500 bg-indigo-500/10 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFolderSelection(f.id)}
                      className="w-4 h-4 accent-indigo-600 rounded"
                    />
                    <Folder className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFolderModalUser(null)}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-bold cursor-pointer"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={saveFolderModal}
                className="flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-2.5 text-xs font-bold shadow-md shadow-emerald-500/20 hover:opacity-95 cursor-pointer"
              >
                {folderModalApprove ? 'Ruxsat berish va saqlash' : 'Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
