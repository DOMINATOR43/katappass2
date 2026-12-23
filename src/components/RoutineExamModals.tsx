import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Download,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Trophy,
  KeyRound,
  Copy,
  Tag,
  RefreshCw,
  LogOut,
  Camera,
  Cloud,
  AlertTriangle,
} from 'lucide-react';
import {
  ROUTINE,
  toBanglaDigits,
  type MockQuestion,
} from '../data/courses';
import {
  checkCoupon,
  enrollFrpb,
  submitPayment,
  type AppUser,
  type StudentPayment,
  type UserLiveData,
  type UserProfileData,
} from '../lib/supabase';
import { playSfx } from '../lib/sound';
import type { ToastTone } from './UiPrimitives';

const PAY_NUMBERS: Record<'bKash' | 'Nagad', string> = {
  bKash: '01874245385',
  Nagad: '01962538556',
};

export function RoutineModal({
  open,
  todayIso,
  onClose,
  onToast,
}: {
  open: boolean;
  todayIso: string;
  onClose: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}) {
  const [pngUrl, setPngUrl] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 900);
    grad.addColorStop(0, '#171016');
    grad.addColorStop(1, '#2a212b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 900);

    ctx.fillStyle = '#d9a7ca';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SAMIUL METHODS · FRPB-27', 60, 74);

    ctx.fillStyle = '#f6f0f4';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('Weekly Class Routine', 60, 128);

    ctx.fillStyle = '#a3959f';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Class Upload Time: ${ROUTINE.time}`, 60, 168);

    let y = 215;
    ROUTINE.rows.forEach(([dt, sub, topic, teacher], idx) => {
      const isToday = dt === todayIso;
      ctx.fillStyle = isToday ? 'rgba(213, 163, 198, 0.16)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(60, y, 960, 82);
      ctx.strokeStyle = isToday ? '#d5a3c6' : 'rgba(232,205,224,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(60, y, 960, 82);

      ctx.fillStyle = '#d9a7ca';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(dt, 84, y + 36);

      ctx.fillStyle = '#f6f0f4';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`${sub} — ${topic}`, 255, y + 36);

      ctx.fillStyle = '#a3959f';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Instructor: ${teacher}`, 255, y + 66);

      ctx.fillStyle = '#8d6c88';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`#${idx + 1}`, 970, y + 48);

      y += 94;
    });

    setPngUrl(canvas.toDataURL('image/png'));
  }, [open, todayIso]);

  if (!open) return null;

  const handleDownload = () => {
    if (!pngUrl) return;
    playSfx('copy');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = 'samiul-methods-routine.png';
    a.click();
    onToast('রুটিন PNG ডাউনলোড শুরু হয়েছে।', 'success');
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Class Routine"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6 animate-sm-pop">
        <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
            <div>
              <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                FRPB-27 ক্লাস রুটিন
              </h3>
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                আপলোডের সময়: {ROUTINE.time}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
            aria-label="Close routine"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5 mb-6">
          {ROUTINE.rows.map(([dt, sub, topic, teacher], idx) => {
            const isToday = dt === todayIso;
            return (
              <div
                key={dt}
                style={{ '--stagger': idx } as React.CSSProperties}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-sm-stagger sm-card-lift ${
                  isToday
                    ? 'bg-[#ecdfe8] dark:bg-[#2a212b] border-[#90507d]/45 dark:border-[#d5a3c6]/45'
                    : 'bg-[#f4eef2]/75 dark:bg-[#0d0a0e]/60 border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)]'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] font-mono-nums">
                    <span>{dt}</span>
                    {isToday && <span>· আজকের ক্লাস</span>}
                  </div>
                  <div className="font-bold text-sm text-[#24171f] dark:text-[#f6f0f4]">
                    {sub} — {topic}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f] shrink-0">
                  {teacher}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
          <span className="text-xs text-[#766671] dark:text-[#a3959f]">
            ফোনে সেভ করে রাখো
          </span>
          <button
            type="button"
            onClick={handleDownload}
            className="sm-btn-sheen inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold transition-all active:scale-[0.98]"
          >
            <Download className="w-4 h-4" />
            <span>Download Routine (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function TimedExamModal({
  open,
  title,
  questions,
  onClose,
}: {
  open: boolean;
  title: string;
  questions: MockQuestion[];
  onClose: () => void;
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!open) return;
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(Math.max(120, questions.length * 35));
  }, [open, questions]);

  useEffect(() => {
    if (!open || submitted || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [open, submitted, secondsLeft]);

  if (!open) return null;

  const score = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
    0,
  );

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  const handleSubmit = () => {
    playSfx('win');
    setSubmitted(true);
  };

  const scorePct = questions.length ? Math.round((score / questions.length) * 100) : 0;
  const ringCircumference = 2 * Math.PI * 20;
  const ringOffset = ringCircumference * (1 - scorePct / 100);

  return (
    <div
      className="fixed inset-0 z-[76] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-sm-fade"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl overflow-hidden animate-sm-pop">
        <div className="px-6 py-4 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">{title}</h3>
            <p className="text-xs text-[#766671] dark:text-[#a3959f] tabular-nums">
              মোট প্রশ্ন: {toBanglaDigits(questions.length)}টি
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ecdfe8] dark:bg-[#2a212b] text-xs font-mono-nums font-bold text-[#24171f] dark:text-[#f6f0f4]">
              <Clock className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca]" />
              <span>
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
              aria-label="Close exam"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {submitted && (
            <div className="p-5 rounded-2xl bg-[#ecdfe8] dark:bg-[#2a212b] border border-[#90507d]/30 dark:border-[#d5a3c6]/30 flex flex-col sm:flex-row items-center justify-between gap-4 animate-sm-pop">
              <div className="flex items-center gap-3.5">
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
                    <circle
                      cx="24"
                      cy="24"
                      r="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      className="text-[#d5a3c6]/40 dark:text-[#151016]"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="text-[#90507d] dark:text-[#d9a7ca] transition-all duration-700 ease-out"
                    />
                  </svg>
                  <Trophy className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca] absolute" />
                </div>
                <div>
                  <h4 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] tabular-nums">
                    তোমার ফলাফল: {toBanglaDigits(score)} / {toBanglaDigits(questions.length)}
                  </h4>
                  <p className="text-xs text-[#5b4553] dark:text-[#dcd0d8] tabular-nums">
                    সঠিক উত্তর {toBanglaDigits(scorePct)}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold active:scale-[0.98] transition-transform"
              >
                সম্পন্ন করো
              </button>
            </div>
          )}

          {questions.map((q, qIdx) => {
            const picked = answers[qIdx];
            return (
              <div
                key={`${q.q}-${qIdx}`}
                style={{ '--stagger': Math.min(qIdx, 8) } as React.CSSProperties}
                className="p-4 rounded-xl border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] bg-[#f4eef2]/75 dark:bg-[#0d0a0e]/50 space-y-3 animate-sm-stagger"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-[#24171f] dark:text-[#f6f0f4]">
                    {toBanglaDigits(qIdx + 1)}. {q.q}
                  </p>
                  <span className="text-[11px] font-semibold text-[#766671] dark:text-[#a3959f] shrink-0">
                    {q.subject}
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = picked === oIdx;
                    const isRight = q.correctIndex === oIdx;
                    let cls =
                      'border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white dark:bg-[#151016] text-[#24171f] dark:text-[#f6f0f4] hover:border-[#90507d] dark:hover:border-[#d5a3c6]';
                    if (submitted) {
                      if (isRight) {
                        cls =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 font-bold animate-sm-pop';
                      } else if (isSelected) {
                        cls =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 animate-sm-shake';
                      }
                    } else if (isSelected) {
                      cls =
                        'border-[#90507d] dark:border-[#d5a3c6] bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] font-bold';
                    }

                    return (
                      <button
                        key={`${oIdx}-${opt}`}
                        type="button"
                        disabled={submitted}
                        onClick={() => {
                          playSfx('tap');
                          setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }));
                        }}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-all active:scale-[0.98] flex items-center justify-between gap-2 ${cls}`}
                      >
                        <span>{opt}</span>
                        {submitted && isRight && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {submitted && isSelected && !isRight && (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {!submitted && (
          <div className="px-6 py-4 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between shrink-0">
            <span className="text-xs text-[#766671] dark:text-[#a3959f] tabular-nums">
              উত্তর দেওয়া হয়েছে: {toBanglaDigits(Object.keys(answers).length)} /{' '}
              {toBanglaDigits(questions.length)}
            </span>
            <button
              type="button"
              onClick={handleSubmit}
              className="sm-btn-sheen px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-all active:scale-[0.98]"
            >
              সাবমিট ও ফলাফল দেখো
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function FrpbEnrollModal({
  open,
  isOpenForEnrollment,
  onClose,
  onEnrolled,
  onGoToPayment,
  onToast,
}: {
  open: boolean;
  isOpenForEnrollment: boolean;
  onClose: () => void;
  onEnrolled: () => void;
  onGoToPayment: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (!open) {
      setShakeKey(0);
      setErrorMsg('');
    }
  }, [open]);

  if (!open) return null;

  const triggerErr = (msg: string) => {
    setErrorMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setErrorMsg('');
    setSubmitting(true);
    const res = await enrollFrpb(code.trim());
    setSubmitting(false);

    if (res === 'enrolled' || res === 'ok') {
      playSfx('win');
      onToast('অভিনন্দন! FRPB-27 কোর্সটি আনলক হয়েছে।', 'success');
      setCode('');
      onEnrolled();
      onClose();
    } else if (res === 'blocked') {
      triggerErr('তোমার অ্যাকাউন্টটি ব্লক করা হয়েছে। অ্যাডমিনের সাথে যোগাযোগ করো।');
    } else if (res === 'closed') {
      triggerErr('এই মুহূর্তে নতুন এনরোলমেন্ট বন্ধ রয়েছে।');
    } else if (res === 'wrong_code' || res === 'invalid') {
      triggerErr('অ্যাক্সেস কোডটি সঠিক নয়। আবার যাচাই করো।');
    } else {
      triggerErr('অ্যাক্সেস কোড যাচাই করা যায়নি।');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[76] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
      role="dialog"
      aria-modal="true"
      aria-label="FRPB-27 Enrollment"
    >
      <div
        key={shakeKey}
        className={`w-full max-w-md rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6 ${
          shakeKey > 0 ? 'animate-sm-shake' : 'animate-sm-pop'
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
            <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
              FRPB-27 কোর্স আনলক করো
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#5b4553] dark:text-[#dcd0d8] mb-4 leading-relaxed">
          {isOpenForEnrollment
            ? 'পেমেন্ট যাচাইয়ের পর প্রাপ্ত অ্যাক্সেস কোডটি নিচে দাও।'
            : 'বর্তমানে নতুন কোড এনরোলমেন্ট সাময়িকভাবে বন্ধ আছে।'}
        </p>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300 mb-4">
            {errorMsg}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Access Code লিখো..."
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
          />
          <button
            type="submit"
            disabled={submitting || !isOpenForEnrollment}
            className="sm-btn-sheen w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm disabled:opacity-50 transition-all active:scale-[0.98]"
          >
            {submitting ? 'যাচাই হচ্ছে...' : 'আনলক করো'}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between text-xs">
          <span className="text-[#766671] dark:text-[#a3959f]">কোড নেই?</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToPayment();
            }}
            className="font-bold text-[#90507d] dark:text-[#d9a7ca] hover:underline"
          >
            bKash / Nagad এ পেমেন্ট করো →
          </button>
        </div>
      </div>
    </div>
  );
}

function normalizeDigits(val: string): string {
  const bn = '০১২৩৪৫৬৭৮৯';
  return val.replace(/[০-৯]/g, (d) => String(bn.indexOf(d)));
}

export function PaymentModal({
  method,
  user,
  basePrice,
  onChangeMethod,
  onRequireLogin,
  onClose,
  onSubmitted,
  onToast,
}: {
  method: 'bKash' | 'Nagad' | null;
  user: AppUser | null;
  basePrice: number | null;
  onChangeMethod: (m: 'bKash' | 'Nagad') => void;
  onRequireLogin: (activeMethod: 'bKash' | 'Nagad') => void;
  onClose: () => void;
  onSubmitted: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}) {
  const [sender, setSender] = useState('');
  const [amount, setAmount] = useState(basePrice ? String(basePrice) : '490');
  const [trx, setTrx] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [couponStatus, setCouponStatus] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const effectiveBase = basePrice && basePrice > 0 ? basePrice : 490;

  useEffect(() => {
    if (method) {
      setStatusMsg('');
      setShakeKey(0);
      if (!appliedCoupon) {
        setAmount(String(effectiveBase));
      }
    }
  }, [method, effectiveBase, appliedCoupon]);

  if (!method) return null;

  const targetNumber = PAY_NUMBERS[method];

  const triggerPayErr = (msg: string) => {
    setStatusMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetNumber);
      playSfx('copy');
      onToast(`${method} নম্বর কপি হয়েছে`, 'success');
    } catch {
      onToast('নম্বরটি চেপে ধরে কপি করো', 'info');
    }
  };

  const handleCheckCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setCouponStatus('প্রথমে একটি কুপন কোড লিখো।');
      return;
    }
    playSfx('tap');
    setCheckingCoupon(true);
    const res = await checkCoupon(clean);
    setCheckingCoupon(false);
    if (res.ok && res.price) {
      setAppliedCoupon(clean);
      setAmount(String(res.price));
      setCouponStatus(
        `কুপন "${clean}" প্রয়োগ হয়েছে! ডিসকাউন্ট মূল্য: ৳${toBanglaDigits(res.price)}`,
      );
      playSfx('win');
    } else {
      setAppliedCoupon('');
      setAmount(String(effectiveBase));
      setCouponStatus('কুপনটি সঠিক নয় বা মেয়াদ শেষ।');
    }
  };

  const handleClearCoupon = () => {
    setAppliedCoupon('');
    setCouponInput('');
    setCouponStatus('');
    setAmount(String(effectiveBase));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin(method);
      return;
    }
    const cleanSender = normalizeDigits(sender).replace(/[\s-]/g, '').replace(/^\+?88/, '');
    const cleanTrx = trx.trim().toUpperCase();
    const numAmt = Number(normalizeDigits(amount).replace(/[^\d.]/g, ''));

    if (!/^01\d{9}$/.test(cleanSender)) {
      triggerPayErr('সঠিক ১১ সংখ্যার মোবাইল নম্বর দাও (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (!numAmt || numAmt <= 0) {
      triggerPayErr('সঠিক টাকার পরিমাণ লিখো।');
      return;
    }
    if (cleanTrx.length < 6) {
      triggerPayErr('সঠিক Transaction ID (কমপক্ষে ৬ অক্ষর) দাও।');
      return;
    }

    setSubmitting(true);
    setStatusMsg('');
    const res = await submitPayment({
      user_id: user.id,
      method,
      sender: cleanSender,
      amount: numAmt,
      trx: cleanTrx,
      ...(appliedCoupon ? { coupon: appliedCoupon } : {}),
    });
    setSubmitting(false);

    if (!res.ok) {
      triggerPayErr(
        res.duplicate
          ? 'এই TrxID আগে জমা দেওয়া হয়েছে।'
          : res.error || 'জমা হয়নি। একটু পরে আবার চেষ্টা করো।',
      );
      return;
    }

    playSfx('pay');
    setSender('');
    setTrx('');
    setAppliedCoupon('');
    setCouponInput('');
    setCouponStatus('');
    onSubmitted();
    onToast('পেমেন্ট তথ্য জমা হয়েছে! যাচাই করার পর জানানো হবে।', 'success');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[76] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
      role="dialog"
      aria-modal="true"
      aria-label={`${method} Payment`}
      onClick={onClose}
    >
      <div
        key={shakeKey}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6 ${
          shakeKey > 0 ? 'animate-sm-shake' : 'animate-sm-pop'
        }`}
      >
        <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
          <div className="flex items-center gap-3">
            <img
              src={method === 'bKash' ? '/assets/media/bkash.png' : '/assets/media/nagad.png'}
              alt={method}
              className="w-10 h-10 rounded-xl object-contain bg-white p-1 border border-[rgba(90,40,75,0.18)]"
            />
            <div>
              <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                {method} Send Money
              </h3>
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                নিচের পার্সোনাল নম্বরে ৳{toBanglaDigits(amount || effectiveBase)} Send Money করো
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
            aria-label="Close payment modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Method Switcher (bKash <-> Nagad) */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b]/80 mb-4">
          {(['bKash', 'Nagad'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                playSfx('tap');
                onChangeMethod(m);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
                method === m
                  ? 'bg-white dark:bg-[#151016] text-[#24171f] dark:text-[#f6f0f4] shadow-sm'
                  : 'text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4]'
              }`}
            >
              <img
                src={m === 'bKash' ? '/assets/media/bkash.png' : '/assets/media/nagad.png'}
                alt={m}
                className="w-4 h-4 rounded object-contain bg-white"
              />
              <span>{m}</span>
            </button>
          ))}
        </div>

        {/* Copyable number */}
        <div className="p-3.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between gap-3 mb-4">
          <div>
            <span className="text-[11px] font-semibold text-[#766671] dark:text-[#a3959f] block">
              {method} Personal Number (Send Money)
            </span>
            <span className="text-lg font-mono-nums font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
              {targetNumber}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
        </div>

        {!user && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 mb-4 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-200 leading-relaxed">
              Send Money করার পর TrxID জমা দিতে আগে লগইন করতে হবে।
            </p>
            <button
              type="button"
              onClick={() => onRequireLogin(method)}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
            >
              লগইন করো
            </button>
          </div>
        )}

        {/* Coupon */}
        <div className="mb-4 space-y-1.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-2.5" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="কুপন কোড (যদি থাকে)"
                disabled={!!appliedCoupon}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-xs font-semibold uppercase text-[#24171f] dark:text-[#f6f0f4] disabled:opacity-70"
              />
            </div>
            {appliedCoupon ? (
              <button
                type="button"
                onClick={handleClearCoupon}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                বাতিল
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckCoupon}
                disabled={checkingCoupon}
                className="px-3.5 py-2 rounded-xl bg-[#24171f] dark:bg-[#2a212b] text-white dark:text-[#f6f0f4] text-xs font-bold disabled:opacity-60"
              >
                {checkingCoupon ? '...' : 'Apply'}
              </button>
            )}
          </div>
          {couponStatus && (
            <p className="text-xs font-semibold text-[#90507d] dark:text-[#d9a7ca]">
              {couponStatus}
            </p>
          )}
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 mb-4">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              যে নম্বর থেকে টাকা পাঠিয়েছ
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="01XXXXXXXXX"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                টাকার পরিমাণ (৳)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm font-mono-nums text-[#24171f] dark:text-[#f6f0f4]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                Transaction ID (TrxID)
              </label>
              <input
                type="text"
                value={trx}
                onChange={(e) => setTrx(e.target.value)}
                placeholder="যেমন: BGD7H2K9"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm uppercase font-mono-nums text-[#24171f] dark:text-[#f6f0f4]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="sm-btn-sheen w-full py-3 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {submitting
              ? 'জমা হচ্ছে...'
              : user
                ? 'পেমেন্ট তথ্য জমা দাও'
                : 'লগইন করে পেমেন্ট জমা দাও'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ProfileDashboardModal({
  open,
  user,
  liveData,
  payments,
  syncState,
  frpbEnrolled,
  onClose,
  onSaveProfile,
  onSyncNow,
  onLogout,
}: {
  open: boolean;
  user: AppUser | null;
  liveData: UserLiveData;
  payments: StudentPayment[];
  syncState: 'synced' | 'syncing' | 'error';
  frpbEnrolled: boolean;
  onClose: () => void;
  onSaveProfile: (profile: UserProfileData) => void;
  onSyncNow: () => void;
  onLogout: () => void;
}) {
  const [form, setForm] = useState<UserProfileData>({});
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setForm({
        nm: liveData['sm-prof']?.nm || user?.name || '',
        cls: liveData['sm-prof']?.cls || 'SSC 2027',
        phone: liveData['sm-prof']?.phone || user?.whatsapp || '',
        school: liveData['sm-prof']?.school || '',
        board: liveData['sm-prof']?.board || 'Dhaka',
        loc: liveData['sm-prof']?.loc || '',
        photo: liveData['sm-prof']?.photo || '',
      });
    }
  }, [open, liveData, user]);

  if (!open || !user) return null;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, sx, sy, size, size, 0, 0, 256, 256);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setForm((prev) => ({ ...prev, photo: dataUrl }));
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(form);
  };

  const completedCount = Object.values(liveData['sm-vp2'] || {}).filter((v) => v === 1).length;

  return (
    <div
      className="fixed inset-0 z-[76] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Student Dashboard & Profile"
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6 space-y-6 animate-sm-pop">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
          <div className="flex items-center gap-3.5">
            <div className="relative">
              {form.photo ? (
                <img
                  src={form.photo}
                  alt={form.nm || 'Avatar'}
                  className="w-14 h-14 rounded-2xl object-cover border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.2)]"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] flex items-center justify-center text-xl font-extrabold">
                  {(form.nm || user.name || 'S').slice(0, 1).toUpperCase()}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-[#24171f] text-white border border-white/20 hover:opacity-90"
                aria-label="Upload profile photo"
              >
                <Camera className="w-3 h-3" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div>
              <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                {form.nm || user.name}
              </h3>
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                {user.email} · {frpbEnrolled ? 'FRPB-27 Enrolled' : 'Free Member'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Store Status Bar */}
        <div className="p-4 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            {syncState === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            ) : (
              <Cloud className="w-4 h-4 text-emerald-500" />
            )}
            <div>
              <span className="font-bold text-[#24171f] dark:text-[#f6f0f4] block">
                User Live Store:{' '}
                {syncState === 'syncing'
                  ? 'Syncing...'
                  : syncState === 'error'
                    ? 'Offline Cache Active'
                    : 'Supabase Live Synced'}
              </span>
              <span className="text-[#766671] dark:text-[#a3959f] tabular-nums">
                সম্পন্ন অধ্যায়: {toBanglaDigits(completedCount)}টি · প্র্যাকটিস শিট:{' '}
                {toBanglaDigits((liveData['sm-ps'] || []).length)}টি
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onSyncNow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#2a212b] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:opacity-90"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
            <span>Sync Now</span>
          </button>
        </div>

        {/* Profile Form */}
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              নাম
            </label>
            <input
              type="text"
              value={form.nm || ''}
              onChange={(e) => setForm((p) => ({ ...p, nm: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              শ্রেণি
            </label>
            <select
              value={form.cls || 'SSC 2027'}
              onChange={(e) => setForm((p) => ({ ...p, cls: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            >
              <option value="Class 6">Class 6</option>
              <option value="Class 7">Class 7</option>
              <option value="Class 8">Class 8</option>
              <option value="Class 9">Class 9</option>
              <option value="Class 10">Class 10</option>
              <option value="SSC 2027">SSC 2027</option>
              <option value="HSC">HSC</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              মোবাইল / WhatsApp
            </label>
            <input
              type="tel"
              value={form.phone || ''}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              বোর্ড
            </label>
            <select
              value={form.board || 'Dhaka'}
              onChange={(e) => setForm((p) => ({ ...p, board: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            >
              {['Dhaka', 'Chattogram', 'Rajshahi', 'Cumilla', 'Jashore', 'Sylhet', 'Dinajpur', 'Barishal', 'Mymensingh', 'Madrasah'].map(
                (b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              স্কুল / প্রতিষ্ঠান
            </label>
            <input
              type="text"
              value={form.school || ''}
              onChange={(e) => setForm((p) => ({ ...p, school: e.target.value }))}
              placeholder="তোমার স্কুলের নাম"
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              জেলা / ঠিকানা
            </label>
            <input
              type="text"
              value={form.loc || ''}
              onChange={(e) => setForm((p) => ({ ...p, loc: e.target.value }))}
              placeholder="যেমন: ঢাকা"
              className="w-full px-3.5 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-950"
            >
              <LogOut className="w-4 h-4" />
              <span>লগআউট করো</span>
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold"
            >
              প্রোফাইল সেভ করো
            </button>
          </div>
        </form>

        {/* My Payments */}
        <div className="pt-4 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] space-y-2.5">
          <h4 className="text-sm font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
            আমার পেমেন্ট হিস্ট্রি ({toBanglaDigits(payments.length)})
          </h4>
          {payments.length === 0 ? (
            <p className="text-xs text-[#766671] dark:text-[#a3959f]">এখনো কোনো পেমেন্ট সাবমিট করা হয়নি।</p>
          ) : (
            <div className="space-y-2">
              {payments.map((p, idx) => (
                <div
                  key={`${p.trx}-${idx}`}
                  style={{ '--stagger': idx } as React.CSSProperties}
                  className="p-3 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/60 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between text-xs animate-sm-stagger sm-card-lift"
                >
                  <div>
                    <span className="font-bold text-[#24171f] dark:text-[#f6f0f4]">
                      {p.method} · ৳{p.amount}
                    </span>
                    <span className="block text-[#766671] dark:text-[#a3959f] font-mono-nums">
                      TrxID: {p.trx} · From {p.sender}
                    </span>
                  </div>
                  <span
                    className={`font-bold uppercase ${
                      p.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : p.status === 'rejected'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {p.status || 'pending'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
