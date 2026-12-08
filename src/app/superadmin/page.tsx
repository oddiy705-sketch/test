'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  Lock,
  Loader2,
  LogOut,
  FilePlus2,
  Users,
  Trophy,
  Sun,
  Moon,
  Bell,
  UserCheck,
  BookOpen,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AppUser, AuthResponse } from '@/types';
import { AdminQuizzesTab } from '@/components/AdminQuizzesTab';
import { AdminUsersTab } from '@/components/AdminUsersTab';
import { LeaderboardTab } from '@/components/LeaderboardTab';

type SuperTab = 'quizzes' | 'users' | 'rating';

interface AdminStats {
  totalStudents: number;
  pendingApprovals: number;
  activeSubscribers: number;
  bannedUsers: number;
  totalQuizzes: number;
  publishedQuizzes: number;
  totalAttempts: number;
  averageScorePercent: number;
}

export default function SuperadminPage() {
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<AppUser | null>(null);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<SuperTab>('quizzes');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  const applyTheme = useCallback((isDark: boolean) => {
    setDarkMode(isDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
    }
    try {
      localStorage.setItem('quiz_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const data = await apiFetch<{ stats: AdminStats }>('/api/admin/stats');
      setStats(data.stats);
    } catch {
      // ignore
    }
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const data = await apiFetch<AuthResponse>('/api/auth/me', {
        method: 'POST',
      });
      if (data.user.role === 'superadmin') {
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let initialDark = false;
    try {
      const saved = localStorage.getItem('quiz_theme');
      if (saved === 'dark' || saved === 'light') {
        initialDark = saved === 'dark';
      } else {
        initialDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
    } catch {
      initialDark = false;
    }

    const t = setTimeout(() => {
      applyTheme(initialDark);
      void checkSession();
    }, 0);
    return () => clearTimeout(t);
  }, [applyTheme, checkSession]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<{ stats: AdminStats }>('/api/admin/stats');
        if (active) setStats(data.stats);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [user, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await apiFetch('/api/superadmin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      setPassword('');
      await checkSession();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Kirishda xatolik');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/superadmin/logout', { method: 'POST' });
    setUser(null);
  };

  const ThemeBtn = (
    <button
      onClick={() => applyTheme(!darkMode)}
      title={darkMode ? 'Kunduzgi rejim' : 'Tungi rejim'}
      className="h-9 w-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
    >
      {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );

  if (checking) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 flex flex-col p-4">
        <div className="flex justify-end">{ThemeBtn}</div>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-purple-500/25">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-extrabold">Superadmin Panel</h1>
              <p className="text-xs text-slate-500">
                Brauzer orqali kirish uchun Superadmin parolini kiriting
              </p>
            </div>

            {loginError && (
              <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600 dark:text-red-400 text-center font-medium">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Superadmin paroli..."
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-3 text-sm outline-none focus:border-purple-500"
                />
              </div>
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-3 text-sm font-bold shadow-md shadow-purple-500/20 hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                Kirish
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col max-w-3xl w-full mx-auto">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/70 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm">Superadmin Panel</h1>
              <p className="text-[11px] text-slate-500">
                Quizlar, Adminlar va Oʼquvchilar boshqaruvi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {ThemeBtn}
            <button
              onClick={handleLogout}
              title="Chiqish"
              className="h-9 px-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Chiqish
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 pb-28 space-y-4">
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <Bell className="w-3.5 h-3.5 text-indigo-500" />
                Kutilmoqda
              </div>
              <div className="text-lg font-extrabold mt-0.5 text-indigo-600 dark:text-indigo-400">
                {stats.pendingApprovals}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                Faol obuna
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {stats.activeSubscribers}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                Testlar
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {stats.publishedQuizzes}/{stats.totalQuizzes}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
                Oʼrtacha ball
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {stats.averageScorePercent}%
              </div>
            </div>
          </div>
        )}

        {activeTab === 'quizzes' && (
          <AdminQuizzesTab canCreateAndDelete={true} onDataChange={loadStats} />
        )}
        {activeTab === 'users' && (
          <AdminUsersTab
            currentUserId={user.id}
            currentUserRole="superadmin"
            onDataChange={loadStats}
          />
        )}
        {activeTab === 'rating' && <LeaderboardTab currentUserId={user.id} />}
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-3 left-3 right-3 z-30">
        <div className="max-w-md mx-auto rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 shadow-xl shadow-slate-900/10 dark:shadow-black/50 flex items-center justify-around px-2 py-2">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
              activeTab === 'quizzes'
                ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <FilePlus2 className="w-5 h-5" />
            Quizlar
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`relative flex flex-col items-center gap-1 px-4 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-5 h-5" />
            Admin & Userlar
            {stats && stats.pendingApprovals > 0 && (
              <span className="absolute top-1 right-3 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                {stats.pendingApprovals}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('rating')}
            className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
              activeTab === 'rating'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trophy className="w-5 h-5" />
            Reyting
          </button>
        </div>
      </nav>
    </div>
  );
}
