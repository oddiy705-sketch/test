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
  Pencil,
  BookOpen,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { Question, Quiz } from '@/types';

interface DraftQuestion {
  question_text: string;
  options: string[];
  correct_option_index: number;
}

interface AdminQuizzesTabProps {
  onDataChange?: () => void;
}

export function AdminQuizzesTab({ onDataChange }: AdminQuizzesTabProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [timeLimit, setTimeLimit] = useState('');
  const [passingScore, setPassingScore] = useState('60');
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
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<{ quizzes: Quiz[] }>('/api/admin/quizzes');
        if (active) setQuizzes(data.quizzes);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Xatolik');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingQuizId(null);
    setTitle('');
    setDescription('');
    setTimeLimit('');
    setPassingScore('60');
    setIsPublished(true);
    setQuestions([
      { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
    ]);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = async (quizId: string) => {
    setLoadingEdit(true);
    setError(null);
    try {
      const data = await apiFetch<{ quiz: Quiz; questions: Question[] }>(
        `/api/admin/quizzes/${quizId}`
      );
      setEditingQuizId(quizId);
      setTitle(data.quiz.title);
      setDescription(data.quiz.description || '');
      setTimeLimit(
        data.quiz.time_limit_minutes ? String(data.quiz.time_limit_minutes) : ''
      );
      setPassingScore(String(data.quiz.passing_score ?? 60));
      setIsPublished(data.quiz.is_published);
      setQuestions(
        data.questions.length > 0
          ? data.questions.map((q) => ({
              question_text: q.question_text,
              options: [
                ...q.options,
                '',
                '',
                '',
                '',
              ].slice(0, Math.max(4, q.options.length)),
              correct_option_index: q.correct_option_index ?? 0,
            }))
          : [
              {
                question_text: '',
                options: ['', '', '', ''],
                correct_option_index: 0,
              },
            ]
      );
      setShowModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Testni yuklashda xatolik');
    } finally {
      setLoadingEdit(false);
    }
  };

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
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yangilashda xatolik');
    }
  };

  const deleteQuiz = async (id: string) => {
    if (!confirm('Haqiqatan ham bu testni oʼchirmoqchimisiz?')) return;
    try {
      await apiFetch(`/api/admin/quizzes/${id}`, { method: 'DELETE' });
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
      onDataChange?.();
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

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedQuestions = questions.map((q) => {
      const nonEmptyPairs = q.options
        .map((opt, origIdx) => ({ text: opt.trim(), origIdx }))
        .filter((item) => item.text.length > 0);
      const remappedCorrectIdx = nonEmptyPairs.findIndex(
        (item) => item.origIdx === q.correct_option_index
      );
      return {
        question_text: q.question_text.trim(),
        options: nonEmptyPairs.map((item) => item.text),
        correct_option_index: remappedCorrectIdx,
      };
    });

    for (let i = 0; i < cleanedQuestions.length; i++) {
      if (!cleanedQuestions[i].question_text) {
        setError(`${i + 1}-savol matnini kiriting.`);
        return;
      }
      if (cleanedQuestions[i].options.length < 2) {
        setError(`${i + 1}-savolda kamida 2 ta variant boʼlishi kerak.`);
        return;
      }
      if (cleanedQuestions[i].correct_option_index < 0) {
        setError(`${i + 1}-savolda boʼsh boʼlmagan toʼgʼri javobni tanlang.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        time_limit_minutes: timeLimit ? Number(timeLimit) : null,
        passing_score: passingScore ? Number(passingScore) : 60,
        is_published: isPublished,
        questions: cleanedQuestions,
      };

      if (editingQuizId) {
        await apiFetch(`/api/admin/quizzes/${editingQuizId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/quizzes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setShowModal(false);
      await loadQuizzes();
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Testlar boshqaruvi</h2>
          <p className="text-xs text-slate-500">
            Jami {quizzes.length} ta test
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-4 py-2.5 text-xs font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Yangi test
        </button>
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
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-2">
          <BookOpen className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm text-slate-500">
            Hali birorta test yaratilmagan.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {quizzes.map((q) => (
            <div
              key={q.id}
              className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm">{q.title}</h3>
                  {q.description && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                      {q.description}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    q.is_published
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-500'
                  }`}
                >
                  {q.is_published ? 'Faol' : 'Qoralama'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium">
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
                  {q.question_count ?? 0} ta savol
                </span>
                {q.time_limit_minutes && (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    {q.time_limit_minutes} daqiqa
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-medium">
                  Oʼtish bali: {q.passing_score ?? 60}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  disabled={loadingEdit}
                  onClick={() => openEditModal(q.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 text-xs font-semibold hover:bg-indigo-500/20 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Tahrirlash
                </button>
                <button
                  onClick={() => togglePublish(q)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Oʼchirish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Quiz Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 pb-3 border-b border-slate-100 dark:border-slate-800 z-10">
              <h3 className="font-bold text-base">
                {editingQuizId ? 'Testni tahrirlash' : 'Yangi test yaratish'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Test nomi *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Anatomiya 1-modul"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Tavsif</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qisqacha izoh..."
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Umumiy vaqt (daqiqa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                    placeholder="Masalan: 30"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Oʼtish bali (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                    placeholder="60"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="flex items-center pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded border-slate-300 w-4 h-4 accent-indigo-600"
                  />
                  Nashr qilish (faol)
                </label>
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
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Savol qoʼshish
                  </button>
                </div>

                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {qIdx + 1}-savol
                      </span>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(qIdx)}
                          className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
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
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                            title="To'g'ri javob"
                            className={`p-1 rounded-full cursor-pointer transition ${
                              q.correct_option_index === optIdx
                                ? 'text-emerald-600 dark:text-emerald-400 scale-110'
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
                            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs outline-none focus:border-indigo-500"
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
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3.5 text-sm font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingQuizId ? 'Oʼzgarishlarni saqlash' : 'Testni saqlash'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
