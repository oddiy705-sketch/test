'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  X,
  Clock,
  HelpCircle,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { Quiz } from '@/types';

interface DraftQuestion {
  question_text: string;
  options: string[];
  correct_option_index: number;
}

export function AdminQuizzesTab() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
  ]);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ quizzes: Quiz[] }>('/api/admin/quizzes');
      setQuizzes(data.quizzes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const togglePublish = async (quiz: Quiz) => {
    try {
      const data = await apiFetch<{ quiz: Quiz }>(
        `/api/admin/quizzes/${quiz.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ is_published: !quiz.is_published }),
        }
      );
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quiz.id
            ? { ...q, is_published: data.quiz.is_published }
            : q
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yangilashda xatolik');
    }
  };

  const deleteQuiz = async (id: string) => {
    if (!confirm('Haqiqatan ham bu testni oʼchirmoqchimisiz?')) return;
    try {
      await apiFetch(`/api/admin/quizzes/${id}`, { method: 'DELETE' });
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oʼchirishda xatolik');
    }
  };

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
    ]);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateQuestionText = (idx: number, text: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, question_text: text } : q))
    );
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: q.options.map((o, oi) => (oi === optIdx ? val : o)),
            }
          : q
      )
    );
  };

  const setCorrectOption = (qIdx: number, optIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx ? { ...q, correct_option_index: optIdx } : q
      )
    );
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedQuestions = questions.map((q) => ({
      question_text: q.question_text.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correct_option_index: q.correct_option_index,
    }));

    for (let i = 0; i < cleanedQuestions.length; i++) {
      if (!cleanedQuestions[i].question_text) {
        setError(`${i + 1}-savol matnini kiriting.`);
        return;
      }
      if (cleanedQuestions[i].options.length < 2) {
        setError(`${i + 1}-savolda kamida 2 ta variant boʼlishi kerak.`);
        return;
      }
      if (
        cleanedQuestions[i].correct_option_index >=
        cleanedQuestions[i].options.length
      ) {
        setError(`${i + 1}-savolda toʼgʼri javobni tanlang.`);
        return;
      }
    }

    setSaving(true);
    try {
      await apiFetch('/api/admin/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          time_limit_minutes: timeLimit ? Number(timeLimit) : null,
          is_published: isPublished,
          questions: cleanedQuestions,
        }),
      });
      setShowCreate(false);
      setTitle('');
      setDescription('');
      setTimeLimit('');
      setQuestions([
        {
          question_text: '',
          options: ['', '', '', ''],
          correct_option_index: 0,
        },
      ]);
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-20">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold">Testlar boshqaruvi</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 text-white px-3.5 py-2 text-xs font-semibold hover:bg-blue-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Yangi test
        </button>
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
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          Hali birorta test yaratilmagan.
        </div>
      ) : (
        <div className="space-y-3">
          {quizzes.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-sm">{q.title}</h3>
                  {q.description && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                      {q.description}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    q.is_published
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-500'
                  }`}
                >
                  {q.is_published ? 'Faol' : 'Qoralama'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <HelpCircle className="w-3.5 h-3.5" />
                  {q.question_count ?? 0} ta savol
                </span>
                {q.time_limit_minutes && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {q.time_limit_minutes} daqiqa
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => togglePublish(q)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {q.is_published ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Yashirish
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Nashr qilish
                    </>
                  )}
                </button>
                <button
                  onClick={() => deleteQuiz(q.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 px-3 py-1.5 text-xs font-medium hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Oʼchirish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Quiz Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base">Yangi test yaratish</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuiz} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Test nomi *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Matematika 1-modul"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Tavsif</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qisqacha izoh..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">
                    Vaqt chegarasi (daqiqa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                    placeholder="Ixtiyoriy"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublished}
                      onChange={(e) => setIsPublished(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Darhol nashr qilish
                  </label>
                </div>
              </div>

              {/* Questions */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Savollar ({questions.length})
                  </span>
                  <button
                    type="button"
                    onClick={addQuestion}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Savol qoʼshish
                  </button>
                </div>

                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        {qIdx + 1}-savol
                      </span>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(qIdx)}
                          className="text-xs text-red-500 hover:underline cursor-pointer"
                        >
                          Oʼchirish
                        </button>
                      )}
                    </div>

                    <input
                      required
                      value={q.question_text}
                      onChange={(e) =>
                        updateQuestionText(qIdx, e.target.value)
                      }
                      placeholder="Savol matnini yozing..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    />

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-slate-500">
                        Variantlar (toʼgʼri javobni belgilang):
                      </span>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCorrectOption(qIdx, optIdx)}
                            title="To'g'ri javob sifatida belgilash"
                            className={`p-1 rounded-full cursor-pointer ${
                              q.correct_option_index === optIdx
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            <CheckCircle2 className="w-5 h-5" />
                          </button>
                          <input
                            value={opt}
                            onChange={(e) =>
                              updateOption(qIdx, optIdx, e.target.value)
                            }
                            placeholder={`${String.fromCharCode(
                              65 + optIdx
                            )} variant`}
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-blue-600 text-white py-3 text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                Testni saqlash
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
