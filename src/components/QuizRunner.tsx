'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AttemptAnswer, Question, Quiz } from '@/types';

interface QuizRunnerProps {
  quizId: string;
  onExit: () => void;
}

interface QuizDetailResponse {
  quiz: Quiz;
  questions: Question[];
}

interface SubmitResponse {
  score: number;
  total_questions: number;
  answers: AttemptAnswer[];
}

export function QuizRunner({ quizId, onExit }: QuizRunnerProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<QuizDetailResponse>(`/api/quizzes/${quizId}`);
        if (!active) return;
        setQuiz(data.quiz);
        setQuestions(data.questions);
        if (data.quiz.time_limit_minutes) {
          setSecondsLeft(data.quiz.time_limit_minutes * 60);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Testni yuklashda xatolik');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [quizId]);

  const handleSubmit = useCallback(async () => {
    if (submitting || result) return;
    setSubmitting(true);
    try {
      const data = await apiFetch<SubmitResponse>(
        `/api/quizzes/${quizId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers }),
        }
      );
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuborishda xatolik');
    } finally {
      setSubmitting(false);
    }
  }, [answers, quizId, result, submitting]);

  useEffect(() => {
    if (secondsLeft === null || result) return;
    if (secondsLeft <= 0) {
      const timeout = setTimeout(() => {
        void handleSubmit();
      }, 0);
      return () => clearTimeout(timeout);
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, result, handleSubmit]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs text-slate-500">Savollar yuklanmoqda...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="p-4 space-y-4">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-600 dark:text-red-400">
          {error || 'Test topilmadi'}
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="p-4 space-y-4">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
          Bu testda hozircha savollar mavjud emas.
        </div>
      </div>
    );
  }

  // Result Screen
  if (result) {
    const percent = Math.round(
      (result.score / Math.max(result.total_questions, 1)) * 100
    );
    const circumference = 2 * Math.PI * 44;
    const strokeDashoffset = circumference - (percent / 100) * circumference;

    return (
      <div className="p-4 space-y-5 pb-24">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-600 p-6 text-white text-center shadow-xl shadow-indigo-500/20">
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-100 mb-3">
            <Sparkles className="w-4 h-4 text-amber-300" />
            Test yakunlandi
          </div>

          {/* Circular Progress */}
          <div className="relative mx-auto w-28 h-28 flex items-center justify-center my-2">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="#ffffff"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold">{percent}%</span>
            </div>
          </div>

          <h2 className="text-lg font-bold mt-2">{quiz.title}</h2>
          <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-4 py-1.5 text-sm font-semibold">
            <Trophy className="w-4 h-4 text-amber-300" />
            {result.score} / {result.total_questions} ta toʼgʼri javob
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
            Javoblar tahlili
          </h3>
          {questions.map((q, idx) => {
            const ans = result.answers.find((a) => a.question_id === q.id);
            const isCorrect = ans?.is_correct;
            return (
              <div
                key={q.id}
                className={`rounded-2xl border p-4 space-y-2 transition ${
                  isCorrect
                    ? 'border-emerald-500/25 bg-emerald-500/5 dark:bg-emerald-950/20'
                    : 'border-rose-500/25 bg-rose-500/5 dark:bg-rose-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold leading-snug">
                    {idx + 1}. {q.question_text}
                  </span>
                  {isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                  )}
                </div>
                <div className="text-xs space-y-1 pt-1">
                  {ans && ans.selected_index >= 0 ? (
                    <p
                      className={
                        isCorrect
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-rose-600 dark:text-rose-400 font-medium'
                      }
                    >
                      Sizning javobingiz: {q.options[ans.selected_index] ?? '—'}
                    </p>
                  ) : (
                    <p className="text-slate-400">Javob belgilanmagan</p>
                  )}
                  {!isCorrect && ans?.correct_index !== undefined && (
                    <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Toʼgʼri javob: {q.options[ans.correct_index]}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onExit}
          className="w-full rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-3.5 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
        >
          Testlar roʼyxatiga qaytish
        </button>
      </div>
    );
  }

  // Active Question Screen
  const currentQ = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progress = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="p-4 space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Chiqish
        </button>

        {secondsLeft !== null && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-sm ${
              secondsLeft < 60
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {formatTime(secondsLeft)}
          </div>
        )}
      </div>

      {/* Progress & Question Navigator Pills */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3.5 space-y-3 shadow-sm">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Savol {currentIndex + 1} / {questions.length}
          </span>
          <span className="text-slate-500 font-medium">
            Belgilangan: {answeredCount}/{questions.length}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {questions.map((q, idx) => {
            const isCurr = idx === currentIndex;
            const isAns = answers[q.id] !== undefined;
            return (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(idx)}
                className={`h-7 min-w-[28px] px-2 rounded-lg text-xs font-bold transition cursor-pointer shrink-0 ${
                  isCurr
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : isAns
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-5 shadow-md shadow-slate-200/40 dark:shadow-black/30 space-y-4">
        <h2 className="text-base font-bold leading-relaxed">
          {currentIndex + 1}. {currentQ.question_text}
        </h2>

        <div className="space-y-2.5">
          {currentQ.options.map((opt, idx) => {
            const isSelected = answers[currentQ.id] === idx;
            return (
              <button
                key={idx}
                onClick={() =>
                  setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }))
                }
                className={`w-full text-left rounded-2xl border p-3.5 text-sm transition-all flex items-center gap-3 cursor-pointer active:scale-[0.99] ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {String.fromCharCode(65 + idx)}
                </span>
                <span className="leading-snug">{opt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-3">
        <button
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="flex-1 inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3.5 text-sm font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-4 h-4" /> Oldingi
        </button>

        {currentIndex < questions.length - 1 ? (
          <button
            onClick={() =>
              setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
            }
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3.5 text-sm font-semibold shadow-md shadow-indigo-500/20 hover:opacity-95 transition cursor-pointer"
          >
            Keyingi <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 text-sm font-semibold shadow-md shadow-emerald-500/20 hover:opacity-95 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Yakunlash
          </button>
        )}
      </div>
    </div>
  );
}
