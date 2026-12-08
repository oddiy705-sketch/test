'use client';

import { ShieldAlert, Ban, Clock, Users, PauseCircle, RefreshCw, Hourglass, XCircle } from 'lucide-react';
import type { AccessStatus } from '@/types';

interface AccessGateProps {
  status: AccessStatus | 'error';
  message?: string;
  onRetry?: () => void;
}

export function AccessGate({ status, message, onRetry }: AccessGateProps) {
  const config: Record<
    AccessStatus | 'error',
    { title: string; desc: string; icon: React.ReactNode; color: string }
  > = {
    ok: {
      title: '',
      desc: '',
      icon: null,
      color: '',
    },
    pending_approval: {
      title: 'Oʼqituvchi tasdigʼi kutilmoqda',
      desc: 'Sizning soʼrovingiz oʼqituvchiga yuborilgan. Oʼqituvchi ruxsat berganidan soʼng testlarni ishlashingiz mumkin boʼladi. (Agar hali raqam yubormagan boʼlsangiz, botda /start bosing.)',
      icon: <Hourglass className="w-12 h-12 text-blue-500" />,
      color: 'bg-blue-500/10 border-blue-500/20',
    },
    rejected: {
      title: 'Soʼrov rad etilgan',
      desc: 'Oʼqituvchi tomonidan sizning testlarga kirish soʼrovingiz rad etilgan. Maʼlumot uchun oʼqituvchi bilan bogʼlaning.',
      icon: <XCircle className="w-12 h-12 text-rose-500" />,
      color: 'bg-rose-500/10 border-rose-500/20',
    },
    banned: {
      title: 'Sizning hisobingiz bloklangan',
      desc: 'Administrator tomonidan sizga cheklov qoʼyilgan. Maʼlumot uchun guruh adminiga murojaat qiling.',
      icon: <Ban className="w-12 h-12 text-red-500" />,
      color: 'bg-red-500/10 border-red-500/20',
    },
    inactive: {
      title: 'Hisobingiz nofaol holatda',
      desc: 'Sizning hisobingiz vaqtincha nofaol qilingan. Faollashtirish uchun administrator bilan bogʼlaning.',
      icon: <PauseCircle className="w-12 h-12 text-amber-500" />,
      color: 'bg-amber-500/10 border-amber-500/20',
    },
    subscription_expired: {
      title: 'Obuna muddati tugagan',
      desc: 'Testlarni ishlash uchun sizda faol obuna (podpiska) boʼlishi kerak. Obunani uzaytirish uchun adminga murojaat qiling.',
      icon: <Clock className="w-12 h-12 text-orange-500" />,
      color: 'bg-orange-500/10 border-orange-500/20',
    },
    not_group_member: {
      title: 'Guruh aʼzoligi tasdiqlanmadi',
      desc: 'Ushbu Mini App faqat mijozning Telegram guruhi aʼzolari uchun ishlaydi. Avval guruhga qoʼshiling va qayta urinib koʼring.',
      icon: <Users className="w-12 h-12 text-blue-500" />,
      color: 'bg-blue-500/10 border-blue-500/20',
    },
    error: {
      title: 'Kirishda xatolik',
      desc: message || 'Ilovani Telegram orqali qayta ochib koʼring.',
      icon: <ShieldAlert className="w-12 h-12 text-rose-500" />,
      color: 'bg-rose-500/10 border-rose-500/20',
    },
  };

  const current = config[status];

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 text-center shadow-sm ${current.color}`}
      >
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/80 dark:bg-slate-900/80 shadow-sm">
          {current.icon}
        </div>
        <h2 className="text-xl font-bold mb-2">{current.title}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          {current.desc}
        </p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 py-2.5 text-sm font-medium hover:opacity-90 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Qayta tekshirish
          </button>
        )}
      </div>
    </div>
  );
}
