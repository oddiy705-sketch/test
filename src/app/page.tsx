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

type Tab = 'quizzes' | 'history' | 'admin_quizzes' | 'admin_users';

export default function HomePage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AppUser | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatus | 'error'>('ok');
  const [authError, setAuthError] = useState<string | undefined>(undefined);
  const [isInsideTelegram, setIsInsideTelegram] = useState(true);
  const [devRoleState, setDevRoleState] = useState<'admin' | 'user'>('user');

  const [activeTab, setActiveTab] = useState<Tab>('quizzes');
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);

  const loadAuth = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(undefined);
    try {
      const data = await apiFetch<AuthResponse>('/api/auth/me', {
        method: 'POST',
      });
      setUser(data.user);
      setAccessStatus(data.accessStatus);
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

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
    }
    setIsInsideTelegram(Boolean(getTelegramInitData()));
    setDevRoleState(getDevRole());
    loadAuth();
  }, [loadAuth]);

  useEffect(() => {
    if (accessStatus === 'ok' && user && activeTab === 'quizzes' && !activeQuizId) {
      loadQuizzes();
    }
  }, [accessStatus, user, activeTab, activeQuizId, loadQuizzes]);

  const handleDevRoleSwitch = (role: 'admin' | 'user') => {
    setDevRole(role);
    setDevRoleState(role);
    setActiveQuizId(null);
    setActiveTab('quizzes');
    loadAuth();
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Avtorizatsiya tekshirilmoqda...</p>
      </div>
    );
  }

  if (accessStatus !== 'ok' || !user) {
    return (
      <div className="flex-1 flex flex-col">
        {!isInsideTelegram && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs">
            <span className="text-amber-700 dark:text-amber-300 font-medium">
              Dev rejim (Telegramdan tashqari)
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleDevRoleSwitch('user')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  devRoleState === 'user'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white/60 dark:bg-slate-800'
                }`}
              >
                User
              </button>
              <button
                onClick={() => handleDevRoleSwitch('admin')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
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
          onExit={() => {
            setActiveQuizId(null);
            loadQuizzes();
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col max-w-2xl w-full mx-auto">
      {/* Dev switcher when outside Telegram */}
      {!isInsideTelegram && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-amber-700 dark:text-amber-300 font-medium">
            Dev rejim
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={() => handleDevRoleSwitch('user')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                devRoleState === 'user'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white/60 dark:bg-slate-800'
              }`}
            >
              User
            </button>
            <button
              onClick={() => handleDevRoleSwitch('admin')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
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

      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/90 dark:bg-slate-950/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              {user.first_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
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
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                  <CalendarClock className="w-3 h-3" />
                  Obuna:{' '}
                  {new Date(user.subscription_expires_at).toLocaleDateString(
                    'uz-UZ'
                  )}
                  gacha
                </p>
              )}
              {user.role === 'admin' && (
                <p className="text-[11px] text-slate-500">Boshqaruv paneli</p>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 p-4 pb-24">
        {activeTab === 'quizzes' && (
          <div className="space-y-3">
            <h2 className="text-base font-bold">Mavjud testlar</h2>

            {quizzesLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
              </div>
            ) : quizzes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
                Hozircha faol testlar yoʼq.
              </div>
            ) : (
              quizzes.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm flex flex-col gap-3"
                >
                  <div>
                    <h3 className="font-bold text-base">{q.title}</h3>
                    {q.description && (
                      <p className="text-xs text-slate-500 mt-1">
                        {q.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <HelpCircle className="w-3.5 h-3.5" />
                        {q.question_count ?? 0} ta savol
                      </span>
                      {q.time_limit_minutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {q.time_limit_minutes} daq
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setActiveQuizId(q.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 text-white px-4 py-2 text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Boshlash
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'history' && <ResultsHistory />}
        {activeTab === 'admin_quizzes' && user.role === 'admin' && (
          <AdminQuizzesTab />
        )}
        {activeTab === 'admin_users' && user.role === 'admin' && (
          <AdminUsersTab currentUserId={user.id} />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-2xl mx-auto flex items-center justify-around px-2 py-2">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeTab === 'quizzes'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500'
            }`}
          >
            <BookOpen className="w-5 h-5" />
            Testlar
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer ${
              activeTab === 'history'
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500'
            }`}
          >
            <History className="w-5 h-5" />
            Natijalar
          </button>

          {user.role === 'admin' && (
            <>
              <button
                onClick={() => setActiveTab('admin_quizzes')}
                className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer ${
                  activeTab === 'admin_quizzes'
                    ? 'text-purple-600 dark:text-purple-400'
                    : 'text-slate-500'
                }`}
              >
                <FilePlus2 className="w-5 h-5" />
                Quizlar
              </button>

              <button
                onClick={() => setActiveTab('admin_users')}
                className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer ${
                  activeTab === 'admin_users'
                    ? 'text-purple-600 dark:text-purple-400'
                    : 'text-slate-500'
                }`}
              >
                <Users className="w-5 h-5" />
                Userlar
              </button>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
