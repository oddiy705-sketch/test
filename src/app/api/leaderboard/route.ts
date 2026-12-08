import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

interface AttemptRow {
  score: number;
  total_questions: number;
  user_id: string;
  users: {
    id: string;
    first_name: string;
    last_name: string | null;
    username: string | null;
    role: string;
    is_banned: boolean;
    is_active: boolean;
  } | null;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  first_name: string;
  last_name: string | null;
  username: string | null;
  attempts_count: number;
  total_correct: number;
  total_questions: number;
  average_score_100: number;
  total_score_100: number;
}

export async function GET(req: Request) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();
  const thirtyDaysAgo = new Date(
    Date.now() - 30 * 86400 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from('quiz_attempts')
    .select(
      'score, total_questions, user_id, users!inner(id, first_name, last_name, username, role, is_banned, is_active)'
    )
    .gte('completed_at', thirtyDaysAgo);

  if (error) {
    return NextResponse.json(
      { error: `Reytingni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  const rows = (data || []) as unknown as AttemptRow[];
  const byUser = new Map<
    string,
    {
      user_id: string;
      first_name: string;
      last_name: string | null;
      username: string | null;
      attempts_count: number;
      total_correct: number;
      total_questions: number;
      sum_score_100: number;
    }
  >();

  for (const row of rows) {
    const u = row.users;
    if (!u || u.role === 'admin' || u.is_banned || !u.is_active) continue;

    const score100 = Math.round(
      (row.score / Math.max(row.total_questions, 1)) * 100
    );

    const existing = byUser.get(u.id);
    if (!existing) {
      byUser.set(u.id, {
        user_id: u.id,
        first_name: u.first_name,
        last_name: u.last_name,
        username: u.username,
        attempts_count: 1,
        total_correct: row.score,
        total_questions: row.total_questions,
        sum_score_100: score100,
      });
    } else {
      existing.attempts_count += 1;
      existing.total_correct += row.score;
      existing.total_questions += row.total_questions;
      existing.sum_score_100 += score100;
    }
  }

  const sorted: LeaderboardEntry[] = Array.from(byUser.values())
    .map((item) => ({
      rank: 0,
      user_id: item.user_id,
      first_name: item.first_name,
      last_name: item.last_name,
      username: item.username,
      attempts_count: item.attempts_count,
      total_correct: item.total_correct,
      total_questions: item.total_questions,
      average_score_100: Math.round(item.sum_score_100 / item.attempts_count),
      total_score_100: item.sum_score_100,
    }))
    .sort((a, b) => {
      if (b.total_score_100 !== a.total_score_100) {
        return b.total_score_100 - a.total_score_100;
      }
      if (b.average_score_100 !== a.average_score_100) {
        return b.average_score_100 - a.average_score_100;
      }
      return b.total_correct - a.total_correct;
    })
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const top50 = sorted.slice(0, 50);
  const myEntry =
    sorted.find((e) => e.user_id === auth.ctx.user.id) ?? null;

  return NextResponse.json({
    leaderboard: top50,
    myEntry,
  });
}
