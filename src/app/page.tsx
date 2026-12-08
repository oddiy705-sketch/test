'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  BookOpen,
  History,
  Users,
  FilePlus2,
  Clock,
  HelpCircle,
  Play,
  Loader2,
  Shield,
  CalendarClock,
  Sun,
  Moon,
  Search,
  Sparkles,
  UserCheck,
  TrendingUp,
  Bell,
  Trophy,
  Folder,
  ChevronRight,
  ArrowLeft,
  Share2,
  Check,
} from 'lucide-react';
import {
  apiFetch,
  getDevRole,
  getTelegramInitData,
  setDevRole,
} from '@/lib/api-client';
import type { AccessStatus, AppUser, AuthResponse, Quiz } from '@/types';
import { AccessGate } from '@/components/AccessGate';
import { QuizRunner } from '@/components/QuizRunner';
import { ResultsHistory } from '@/components/ResultsHistory';
import { AdminUsersTab } from '@/components/AdminUsersTab';
import { AdminQuizzesTab } from '@/components/AdminQuizzesTab';
import { LeaderboardTab } from '@/components/LeaderboardTab';

type Tab = 'quizzes' | 'history' | 'rating' | 'admin_quizzes' | 'admin_users';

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

export default function HomePage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AppUser | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatus | 'error'>('ok');
  const [authError, setAuthError] = useState<string | undefined>(undefined);
  const [isLocalhost, setIsLocalhost] = useState(false);
  const [isInsideTelegram, setIsInsideTelegram] = useState(true);
  const [devRoleState, setDevRoleState] = useState<'admin' | 'user'>('user');
  const [darkMode, setDarkMode] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>('quizzes');
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizSearch, setQuizSearch] = useState('');
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [quizzesLoading, setQuizzesLoading] = useState(true);
  const [copiedQuizId, setCopiedQuizId] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  const applyTheme = useCallback((isDark: boolean) => {
    setDarkMode(isDark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
    }
    try {
      localStorage.setItem('quiz_theme_v2', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(undefined);
    try {
      const data = await apiFetch<AuthResponse>('/api/auth/me', {
        method: 'POST',
      });
      setUser(data.user);
      setAccessStatus(data.accessStatus);
      setNowMs(Date.now());
    } catch (err) {
      const e = err as Error & { accessStatus?: AccessStatus };
      if (e.accessStatus) {
        setAccessStatus(e.accessStatus);
      } else {
        setAccessStatus('error');
        setAuthError(e.message);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loadQuizzes = useCallback(async () => {
    setQuizzesLoading(true);
    try {
      const data = await apiFetch<{ quizzes: Quiz[] }>('/api/quizzes');
      setQuizzes(data.quizzes);
    } catch {
      // handled gracefully
    } finally {
      setQuizzesLoading(false);
    }
  }, []);

  const loadAdminStats = useCallback(async () => {
    try {
      const data = await apiFetch<{ stats: AdminStats }>('/api/admin/stats');
      setAdminStats(data.stats);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
    }

    // Default to Light mode unless user explicitly saved 'dark'
    let initialDark = false;
    try {
      const saved = localStorage.getItem('quiz_theme_v2');
      if (saved === 'dark') {
        initialDark = true;
      }
    } catch {
      initialDark = false;
    }

    const timer = setTimeout(() => {
      applyTheme(initialDark);
      const host = window.location.hostname;
      setIsLocalhost(host === 'localhost' || host === '127.0.0.1');
      setIsInsideTelegram(Boolean(getTelegramInitData()));
      setDevRoleState(getDevRole());
      const qParam = new URLSearchParams(window.location.search).get('quizId');
      if (qParam) {
        setActiveQuizId(qParam);
      }
      void loadAuth();
    }, 0);

    return () => clearTimeout(timer);
  }, [applyTheme, loadAuth]);

  useEffect(() => {
    if (accessStatus !== 'ok' || !user) return;
    let active = true;

    (async () => {
      if (activeTab === 'quizzes' && !activeQuizId) {
        try {
          const data = await apiFetch<{ quizzes: Quiz[] }>('/api/quizzes');
          if (active) setQuizzes(data.quizzes);
        } catch {
          // ignore
        } finally {
          if (active) setQuizzesLoading(false);
        }
      }
      if (user.role === 'admin') {
        try {
          const data = await apiFetch<{ stats: AdminStats }>('/api/admin/stats');
          if (active) setAdminStats(data.stats);
        } catch {
          // ignore
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [accessStatus, user, activeTab, activeQuizId]);

  const handleDevRoleSwitch = (role: 'admin' | 'user') => {
    setDevRole(role);
    setDevRoleState(role);
    setActiveQuizId(null);
    setActiveTab('quizzes');
    loadAuth();
  };

  const handleShareQuiz = async (quizId: string) => {
    const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
    const shareUrl = botUsername
      ? `https://t.me/${botUsername}?start=quiz_${quizId}`
      : `${window.location.origin}?quizId=${quizId}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedQuizId(quizId);
      setTimeout(() => {
        setCopiedQuizId((curr) => (curr === quizId ? null : curr));
      }, 2000);
    } catch {
      window.prompt('Test havolasini nusxalang:', shareUrl);
    }
  };

  const ThemeButton = (
    <button
      onClick={() => applyTheme(!darkMode)}
      title={darkMode ? 'Kunduzgi rejim' : 'Tungi rejim'}
      className="h-9 w-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
    >
      {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );

  const showDevBar = isLocalhost && !isInsideTelegram;

  if (authLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6">
        <div className="h-14 w-14 rounded-3xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
          <Loader2 className="w-7 h-7 animate-spin text-white" />
        </div>
        <p className="text-sm font-medium text-slate-500">
          Avtorizatsiya tekshirilmoqda...
        </p>
      </div>
    );
  }

  if (accessStatus !== 'ok' || !user) {
    return (
      <div className="flex-1 flex flex-col">
        {showDevBar && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs">
            <span className="text-amber-700 dark:text-amber-300 font-semibold">
              Dev rejim (Localhost)
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleDevRoleSwitch('user')}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  devRoleState === 'user'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white/60 dark:bg-slate-800'
                }`}
              >
                User
              </button>
              <button
                onClick={() => handleDevRoleSwitch('admin')}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  devRoleState === 'admin'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white/60 dark:bg-slate-800'
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        )}
        <div className="flex justify-end p-4 pb-0">{ThemeButton}</div>
        <AccessGate
          status={accessStatus}
          message={authError}
          onRetry={loadAuth}
        />
      </div>
    );
  }

  if (activeQuizId) {
    return (
      <div className="flex-1 flex flex-col max-w-2xl w-full mx-auto">
        <QuizRunner
          quizId={activeQuizId}
          darkMode={darkMode}
          onToggleTheme={() => applyTheme(!darkMode)}
          onExit={() => {
            setActiveQuizId(null);
            loadQuizzes();
          }}
        />
      </div>
    );
  }

  const filteredQuizzes = quizzes.filter((q) => {
    const s = quizSearch.trim().toLowerCase();
    if (!s) return true;
    return (
      q.title.toLowerCase().includes(s) ||
      (q.description || '').toLowerCase().includes(s)
    );
  });

  const daysLeft = user.subscription_expires_at
    ? Math.max(
        0,
        Math.ceil(
          (new Date(user.subscription_expires_at).getTime() - nowMs) /
            86400000
        )
      )
    : 0;

  return (
    <div className="flex-1 flex flex-col max-w-2xl w-full mx-auto overflow-x-hidden">
      {/* Dev switcher only on localhost */}
      {showDevBar && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-amber-700 dark:text-amber-300 font-semibold">
            Dev rejim (Localhost)
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={() => handleDevRoleSwitch('user')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                devRoleState === 'user'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/60 dark:bg-slate-800'
              }`}
            >
              User
            </button>
            <button
              onClick={() => handleDevRoleSwitch('admin')}
              className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                devRoleState === 'admin'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/60 dark:bg-slate-800'
              }`}
            >
              Admin
            </button>
          </div>
        </div>
      )}

      {/* Premium Sticky Header */}
      <header className="sticky top-0 z-20 bg-slate-50/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/70 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-indigo-500/20 shrink-0">
              {user.first_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-bold text-sm truncate">
                  {user.first_name} {user.last_name || ''}
                </h1>
                {user.role === 'admin' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 px-2 py-0.5 text-[10px] font-bold">
                    <Shield className="w-3 h-3" /> Admin
                  </span>
                )}
              </div>
              {user.role !== 'admin' && user.subscription_expires_at && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                  <CalendarClock className="w-3 h-3" />
                  Obuna: {daysLeft} kun qoldi
                </p>
              )}
              {user.role === 'admin' && (
                <p className="text-[11px] text-slate-500">
                  Oʼqituvchi boshqaruv paneli
                </p>
              )}
            </div>
          </div>

          {ThemeButton}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 pb-28 space-y-4">
        {/* Admin Analytics Summary Banner */}
        {user.role === 'admin' && adminStats && activeTab.startsWith('admin') && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <Bell className="w-3.5 h-3.5 text-indigo-500" />
                Kutilmoqda
              </div>
              <div className="text-lg font-extrabold mt-0.5 text-indigo-600 dark:text-indigo-400">
                {adminStats.pendingApprovals}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                Faol obuna
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {adminStats.activeSubscribers}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                Testlar
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {adminStats.publishedQuizzes}/{adminStats.totalQuizzes}
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
                Oʼrtacha ball
              </div>
              <div className="text-lg font-extrabold mt-0.5">
                {adminStats.averageScorePercent}%
              </div>
            </div>
          </div>
        )}

        {activeTab === 'quizzes' && (
          <div className="space-y-4">
            {/* Welcome Banner */}
            <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-600 p-5 text-white shadow-lg shadow-indigo-500/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-100 mb-1">
                <Sparkles className="w-4 h-4 text-amber-300" />
                Bilimingizni sinang
              </div>
              <h2 className="text-lg font-extrabold">Mavjud testlar</h2>
              <p className="text-xs text-blue-100 mt-1">
                Quyidagi testlardan birini tanlab ishlashni boshlang.
              </p>
            </div>

            {/* Search */}
            {quizzes.length > 0 && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quizSearch}
                  onChange={(e) => setQuizSearch(e.target.value)}
                  placeholder="Test nomi boʼyicha qidirish..."
                  className="w-full rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-indigo-500 shadow-sm"
                />
              </div>
            )}

            {quizzesLoading ? (
              <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-8 space-y-3 text-center shadow-sm">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Testlar yuklanmoqda...
                </p>
                <div className="w-full max-w-xs mx-auto h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 animate-pulse" />
                </div>
              </div>
            ) : filteredQuizzes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center text-sm text-slate-500">
                Hozircha faol testlar topilmadi.
              </div>
            ) : (() => {
              // Build unique folder list from quizzes
              const folderMap = new Map<string, { id: string; name: string; count: number }>();
              for (const q of filteredQuizzes) {
                if (q.folder_id && q.folder_name) {
                  const curr = folderMap.get(q.folder_id);
                  if (curr) {
                    curr.count += 1;
                  } else {
                    folderMap.set(q.folder_id, {
                      id: q.folder_id,
                      name: q.folder_name,
                      count: 1,
                    });
                  }
                }
              }
              const folderList = Array.from(folderMap.values());
              const isSearching = quizSearch.trim().length > 0;
              const activeFolder = openFolderId
                ? folderMap.get(openFolderId) || null
                : null;

              const quizzesToShow = isSearching
                ? filteredQuizzes
                : activeFolder
                ? filteredQuizzes.filter((q) => q.folder_id === activeFolder.id)
                : folderList.length > 0
                ? filteredQuizzes.filter((q) => !q.folder_id)
                : filteredQuizzes;

              return (
                <div className="space-y-3">
                  {/* Back button when inside a folder */}
                  {!isSearching && activeFolder && (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => setOpenFolderId(null)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Papkalarga qaytish
                      </button>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 text-xs font-bold">
                        <Folder className="w-3.5 h-3.5" /> {activeFolder.name}
                      </span>
                    </div>
                  )}

                  {/* Folder Cards at root level */}
                  {!isSearching && !activeFolder && folderList.length > 0 && (
                    <div className="space-y-2.5">
                      {folderList.map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setOpenFolderId(f.id)}
                          className="w-full text-left rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 shadow-sm hover:shadow-md transition flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-11 w-11 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                              <Folder className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-bold text-sm truncate">
                                {f.name}
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {f.count} ta test
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Quiz Cards */}
                  {quizzesToShow.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 shadow-sm hover:shadow-md transition flex flex-col gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base">{q.title}</h3>
                          {q.folder_name && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 text-[11px] font-bold">
                              <Folder className="w-3 h-3" /> {q.folder_name}
                            </span>
                          )}
                        </div>
                        {q.description && (
                          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                            {q.description}
                          </p>
                        )}
                        {user.role === 'user' && q.last_attempt && (
                          <p
                            className={`text-xs font-semibold mt-1.5 ${
                              q.last_attempt.score_100 >= (q.passing_score ?? 60)
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            Oxirgi natijangiz: {q.last_attempt.score} ta toʼgʼri javob ({q.last_attempt.score_100} ball)
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 font-medium">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                            <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
                            {q.question_count ?? 0} ta savol
                          </span>
                          {q.time_limit_minutes && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                              <Clock className="w-3.5 h-3.5 text-amber-500" />
                              {q.time_limit_minutes} daq
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                            Oʼtish: {q.passing_score ?? 60} ball
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {(user.role === 'admin' || user.role === 'superadmin') && (
                            <button
                              onClick={() => handleShareQuiz(q.id)}
                              className={`inline-flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                                copiedQuizId === q.id
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20'
                              }`}
                            >
                              {copiedQuizId === q.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5" /> Nusxalandi
                                </>
                              ) : (
                                <>
                                  <Share2 className="w-3.5 h-3.5" /> Ulashish
                                </>
                              )}
                            </button>
                          )}

                          <button
                            onClick={() => setActiveQuizId(q.id)}
                            className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-4 py-2 text-xs font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" /> Boshlash
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {activeTab === 'history' && (
          <ResultsHistory onRetake={(qid) => setActiveQuizId(qid)} />
        )}
        {activeTab === 'rating' && (
          <LeaderboardTab currentUserId={user.id} />
        )}
        {activeTab === 'admin_quizzes' &&
          (user.role === 'admin' || user.role === 'superadmin') && (
            <AdminQuizzesTab
              onDataChange={loadAdminStats}
              canCreateAndDelete={user.role === 'superadmin'}
            />
          )}
        {activeTab === 'admin_users' &&
          (user.role === 'admin' || user.role === 'superadmin') && (
            <AdminUsersTab
              currentUserId={user.id}
              currentUserRole={user.role}
              onDataChange={loadAdminStats}
            />
          )}
      </main>

      {/* Floating Glassmorphic Bottom Navigation */}
      <nav className="fixed bottom-3 left-3 right-3 z-30">
        <div className="max-w-md mx-auto rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/80 shadow-xl shadow-slate-900/10 dark:shadow-black/50 flex items-center justify-around px-2 py-2">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
              activeTab === 'quizzes'
                ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            Testlar
          </button>

          {user.role === 'user' && (
            <button
              onClick={() => setActiveTab('history')}
              className={`flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <History className="w-5 h-5" />
              Natijalar
            </button>
          )}

          <button
            onClick={() => setActiveTab('rating')}
            className={`flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
              activeTab === 'rating'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trophy className="w-5 h-5" />
            Reyting
          </button>

          {user.role === 'admin' && (
            <>
              <button
                onClick={() => setActiveTab('admin_quizzes')}
                className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
                  activeTab === 'admin_quizzes'
                    ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <FilePlus2 className="w-5 h-5" />
                Quizlar
              </button>

              <button
                onClick={() => setActiveTab('admin_users')}
                className={`relative flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl text-[11px] font-semibold transition cursor-pointer ${
                  activeTab === 'admin_users'
                    ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Users className="w-5 h-5" />
                Userlar
                {adminStats && adminStats.pendingApprovals > 0 && (
                  <span className="absolute top-1 right-2 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {adminStats.pendingApprovals}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
