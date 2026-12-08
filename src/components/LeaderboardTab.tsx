'use client';

import { useEffect, useState } from 'react';
import { Trophy, Medal, Loader2, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { LeaderboardEntry } from '@/app/api/leaderboard/route';

interface LeaderboardTabProps {
  currentUserId: string;
}

export function LeaderboardTab({ currentUserId }: LeaderboardTabProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [myEntry, setMyEntry] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<{
          leaderboard: LeaderboardEntry[];
          myEntry: LeaderboardEntry | null;
        }>('/api/leaderboard');
        if (!active) return;
        setEntries(data.leaderboard);
        setMyEntry(data.myEntry);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Reytingni yuklashda xatolik'
        );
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

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-white flex items-center justify-center shadow-md shadow-amber-500/30 shrink-0">
          <Trophy className="w-4 h-4" />
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-slate-300 to-slate-400 text-slate-900 flex items-center justify-center shadow-sm shrink-0">
          <Medal className="w-4 h-4" />
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-700 text-white flex items-center justify-center shadow-sm shrink-0">
          <Medal className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="h-9 w-9 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center font-extrabold text-xs shrink-0">
        #{rank}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 p-5 text-white shadow-lg shadow-orange-500/20">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-100 mb-1">
          <Sparkles className="w-4 h-4" />
          Oxirgi 30 kun natijalari
        </div>
        <h2 className="text-lg font-extrabold">Top 50 oʼquvchilar reytingi</h2>
        <p className="text-xs text-amber-100 mt-1">
          Soʼnggi 1 oy ichida testlardan eng yuqori natija toʼplagan oʼquvchilar.
        </p>
      </div>

      {/* Current Student's Rank Summary */}
      {myEntry && (
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-8 px-2.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
              #{myEntry.rank}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 truncate">
                Sizning oʼrningiz
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {myEntry.attempts_count} ta test • Oʼrtacha {myEntry.average_score_100} ball
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
              {myEntry.total_score_100} ball
            </span>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-2">
          <Trophy className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-500">
            Oxirgi 1 oyda hali test ishlagan oʼquvchilar yoʼq.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((e) => {
            const isMe = e.user_id === currentUserId;
            return (
              <div
                key={e.user_id}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 shadow-sm transition ${
                  isMe
                    ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-950/30'
                    : 'border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getRankBadge(e.rank)}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm truncate">
                        {e.first_name} {e.last_name || ''}
                      </span>
                      {isMe && (
                        <span className="rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-bold">
                          Siz
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {e.username ? `@${e.username} • ` : ''}
                      {e.attempts_count} ta test • Oʼrtacha {e.average_score_100} ball
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                    {e.total_score_100}
                  </div>
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">
                    ball
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
