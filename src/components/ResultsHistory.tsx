'use client';

import { useEffect, useState } from 'react';
import { Award, Calendar, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { QuizAttempt } from '@/types';

export function ResultsHistory() {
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
        <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (attempts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
        Siz hali birorta test ishlamagansiz.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {attempts.map((a) => {
        const pct = Math.round(
          (a.score / Math.max(a.total_questions, 1)) * 100
        );
        return (
          <div
            key={a.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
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
            <div className="text-right shrink-0">
              <div className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-3 py-1 text-xs font-bold">
                <Award className="w-3.5 h-3.5" />
                {a.score}/{a.total_questions} ({pct}%)
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
