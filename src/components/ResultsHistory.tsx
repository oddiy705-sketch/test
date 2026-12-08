'use client';

import { useEffect, useState } from 'react';
import { Award, Calendar, Loader2, TrendingUp, CheckCircle, RotateCcw } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { QuizAttempt } from '@/types';

interface ResultsHistoryProps {
  onRetake?: (quizId: string) => void;
}

export function ResultsHistory({ onRetake }: ResultsHistoryProps) {
  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<{ attempts: QuizAttempt[] }>('/api/attempts');
        if (!active) return;
        setAttempts(data.attempts);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Xatolik');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (attempts.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-2">
        <Award className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
        <p className="text-sm font-medium text-slate-500">
          Siz hali birorta test ishlamagansiz.
        </p>
      </div>
    );
  }

  const avgPct = Math.round(
    attempts.reduce(
      (acc, a) => acc + (a.score / Math.max(a.total_questions, 1)) * 100,
      0
    ) / attempts.length
  );

  return (
    <div className="space-y-4">
      {/* Mini Summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3.5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle className="w-4 h-4 text-indigo-500" />
            Jami urinishlar
          </div>
          <div className="text-xl font-extrabold mt-1">{attempts.length}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3.5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            Oʼrtacha natija
          </div>
          <div className="text-xl font-extrabold mt-1">{avgPct}%</div>
        </div>
      </div>

      <div className="space-y-2.5">
        {attempts.map((a) => {
          const pct = Math.round(
            (a.score / Math.max(a.total_questions, 1)) * 100
          );
          const badgeColor =
            pct >= 80
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              : pct >= 50
              ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400';

          return (
            <div
              key={a.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3 shadow-sm"
            >
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate">
                  {a.quizzes?.title || 'Test'}
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(a.completed_at).toLocaleString('uz-UZ', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <div
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${badgeColor}`}
                >
                  <Award className="w-3.5 h-3.5" />
                  {pct} ball ({a.score}/{a.total_questions})
                </div>
                {onRetake && a.quiz_id && (
                  <button
                    onClick={() => onRetake(a.quiz_id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2.5 py-1 text-[11px] font-bold hover:bg-indigo-500/20 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Qayta ishlash
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
