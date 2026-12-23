import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  ShieldCheck,
  KeyRound,
  Megaphone,
  ShoppingBag,
  ExternalLink,
  CreditCard,
} from 'lucide-react';
import { playSfx } from '../lib/sound';
import { toBanglaDigits } from '../data/courses';
import type { AppUser } from '../lib/supabase';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (!toasts.length) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`animate-sm-pop pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium transition-all ${
            t.tone === 'success'
              ? 'bg-emerald-950/95 text-emerald-50 border-emerald-700/70'
              : t.tone === 'error'
                ? 'bg-rose-950/95 text-rose-50 border-rose-700/70'
                : 'bg-[#151016]/95 text-[#f6f0f4] border-[rgba(232,205,224,0.2)]'
          }`}
        >
          {t.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : t.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#d9a7ca] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            className="text-[#a3959f] hover:text-white shrink-0 p-0.5"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export interface DialogRequest {
  mode: 'confirm' | 'prompt';
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  placeholder?: string;
  defaultValue?: string;
  danger?: boolean;
  onConfirm: (inputValue?: string) => void;
}

export function ConfirmPromptModal({
  request,
  onClose,
}: {
  request: DialogRequest | null;
  onClose: () => void;
}) {
  const [val, setVal] = useState('');

  useEffect(() => {
    if (request) {
      setVal(request.defaultValue ?? '');
    }
  }, [request]);

  if (!request) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fn = request.onConfirm;
    onClose();
    fn(request.mode === 'prompt' ? val : undefined);
  };

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[85] bg-[#0d0a0e]/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={request.title}
    >
      <div className="animate-sm-pop w-full max-w-md rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h3 className="text-lg font-bold text-[#24171f] dark:text-[#f6f0f4]">{request.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed mb-4">
          {request.message}
        </p>
        <form onSubmit={submit} className="space-y-4">
          {request.mode === 'prompt' && (
            <input
              type="text"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={request.placeholder || 'এখানে লিখুন...'}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
            />
          )}
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-[#5b4553] dark:text-[#dcd0d8] bg-[#ecdfe8] dark:bg-[#2a212b] hover:opacity-90 transition-opacity"
            >
              {request.cancelLabel || 'বাতিল'}
            </button>
            <button
              type="submit"
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-opacity ${
                request.danger
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
              }`}
            >
              {request.confirmLabel || 'নিশ্চিত করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export type PolicyKey = 'refund' | 'terms' | 'privacy' | null;

export function PolicyModal({
  policy,
  onClose,
}: {
  policy: PolicyKey;
  onClose: () => void;
}) {
  if (!policy) return null;

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[80] bg-[#0d0a0e]/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Policy"
      onClick={onClose}
    >
      <div
        className="animate-sm-pop w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6 sm:p-8 text-[#5b4553] dark:text-[#dcd0d8]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
            <h3 className="text-xl font-bold text-[#24171f] dark:text-[#f6f0f4]">
              {policy === 'refund'
                ? 'Refund Policy'
                : policy === 'terms'
                  ? 'Terms & Conditions'
                  : 'Privacy Policy'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {policy === 'refund' && (
          <div className="space-y-4 text-sm leading-relaxed">
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">1. Welcome</h4>
              <p>
                Welcome to Samiul Methods. Thank you for showing interest in our courses. We want
                you to have a great positive experience through purchasing our various courses and
                materials.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">2. Refund Policy</h4>
              <p>
                After purchasing our courses, no refunds are given for any reason, whether online or
                offline. If there are any problems with the course, we will try to resolve them,
                but money will not be refunded.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">
                3. Course Exchange Policy
              </h4>
              <p>
                We also do not exchange courses. Once a course is purchased, it cannot be changed or
                exchanged with another course. We do not encourage any service exchange of our
                courses.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">
                4. Refund Processing Timeline
              </h4>
              <p>
                Although we generally do not provide refunds, if a refund is approved under special
                circumstances, it may take 7 to 10 business days to process.
              </p>
            </div>
            <p className="font-medium text-[#24171f] dark:text-[#f6f0f4]">
              Thank you for understanding our policy.
            </p>
          </div>
        )}

        {policy === 'terms' && (
          <div className="space-y-4 text-sm leading-relaxed">
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">1. Account</h4>
              <p>
                Give correct information when you log in. Keep your account and access code to
                yourself. An account can be used on a limited number of devices.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">2. Course use</h4>
              <p>
                Classes and notes are for your own study only. Do not copy, record, share or resell
                them.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">3. Payment</h4>
              <p>
                Send money only to the number shown on this website and submit the correct TrxID.
                Access is given after the payment is checked.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">4. Misuse</h4>
              <p>Access may be stopped if these terms are broken.</p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">5. Changes</h4>
              <p>
                Courses, schedules and these terms may be updated. The latest version is shown here.
              </p>
            </div>
          </div>
        )}

        {policy === 'privacy' && (
          <div className="space-y-4 text-sm leading-relaxed">
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">
                1. What we collect
              </h4>
              <p>
                Your name, email or phone number, class, study progress, reviews, device information
                and last visit. When you submit a payment: the sender number, amount and TrxID.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">2. Why</h4>
              <p>
                To log you in, give course access, save progress, check payments and help you.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">
                3. Who can see it
              </h4>
              <p>
                Admins can see your name, Gmail or phone, progress and last visit, and the payment
                details you submit. We do not sell your data.
              </p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">4. Services</h4>
              <p>Login and data storage use Supabase. Google or email is used to log in.</p>
            </div>
            <div>
              <h4 className="font-bold text-[#24171f] dark:text-[#f6f0f4] mb-1">5. Your choice</h4>
              <p>To correct or delete your data, message us using the chat section on this site.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DemoNotFoundModal({
  open,
  user,
  frpbOpen,
  onClose,
  onOpenEnroll,
  onOpenPayment,
  onOpenAuth,
}: {
  open: boolean;
  user: AppUser | null;
  frpbOpen: boolean;
  onClose: () => void;
  onOpenEnroll: () => void;
  onOpenPayment: () => void;
  onOpenAuth: (msg: string) => void;
}) {
  if (!open) return null;

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[82] bg-[#0d0a0e]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Demo Class Not Found"
      onClick={onClose}
    >
      <div
        className="animate-sm-pop relative w-full max-w-[410px] rounded-3xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shadow-2xl p-6 sm:p-8 text-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient plum glow behind icon composition */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-[#d5a3c6]/20 dark:bg-[#d5a3c6]/12 blur-3xl animate-sm-orb"
        />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors z-10"
          aria-label="Close demo modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Animated Conic Halo + Floating Portrait + Slashed Camera Badge */}
        <div className="relative w-[132px] h-[132px] mx-auto mb-5 flex items-center justify-center">
          {/* Expanding Ping Ring */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-[#90507d]/45 dark:border-[#d5a3c6]/50 animate-sm-ring-ping"
          />
          {/* Rotating Conic Rim */}
          <div
            aria-hidden="true"
            className="relative w-full h-full rounded-full p-[3px] overflow-hidden shadow-lg shadow-[#90507d]/25"
          >
            <div className="absolute inset-[-45%] bg-[conic-gradient(from_0deg,#8d6c88,#d5a3c6,#f6f0f4,#90507d,#8d6c88)] animate-sm-spin-slow" />
            <div className="relative w-full h-full rounded-full bg-[#f4eef2] dark:bg-[#151016] p-1.5 flex items-center justify-center">
              <img
                src="/assets/media/teacher_1.jpg"
                alt="Samiul Sir"
                className="w-[104px] h-[104px] rounded-full object-cover animate-sm-float border-2 border-[#90507d]/30 dark:border-[#d5a3c6]/40"
              />
            </div>
          </div>

          {/* Floating Slashed Camera Indicator Badge */}
          <div className="absolute -bottom-1 -right-1 w-10 h-10 rounded-full bg-white dark:bg-[#2a212b] border-2 border-[#f4eef2] dark:border-[#151016] shadow-lg flex items-center justify-center animate-sm-float">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
              <rect
                x="2.5"
                y="6"
                width="13"
                height="12"
                rx="2.5"
                stroke="currentColor"
                strokeWidth="2"
                className="text-[#90507d] dark:text-[#d9a7ca]"
              />
              <path
                d="M15.5 10l5-3v10l-5-3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[#90507d] dark:text-[#d9a7ca]"
              />
              <line
                x1="3"
                y1="3"
                x2="21"
                y2="21"
                stroke="#f43f5e"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="animate-sm-slash"
              />
            </svg>
          </div>
        </div>

        <p className="relative text-[11px] font-extrabold uppercase tracking-widest text-[#90507d] dark:text-[#d9a7ca] mb-1">
          FRPB-27 · DEMO CLASS
        </p>
        <h3 className="relative text-2xl font-extrabold tracking-tight sm-demo-shimmer-text mb-2">
          Demo Class Not Found
        </h3>
        <p className="relative text-xs sm:text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed mb-6">
          সমিউল স্যার ফ্রি ডেমো ক্লাস প্রস্তুত করছেন। সম্পূর্ণ ১৪টি বিষয়ের ক্লাস ও রুটিন আনলক করতে FRPB-27 ব্যাচে এনরোল করো।
        </p>

        <div className="relative space-y-2.5">
          {frpbOpen && (
            <button
              type="button"
              onClick={() => {
                playSfx('tap');
                onClose();
                if (!user) {
                  onOpenAuth('অ্যাক্সেস কোড দিতে আগে লগইন করো।');
                } else {
                  onOpenEnroll();
                }
              }}
              className="sm-btn-sheen w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md shadow-[#90507d]/25 transition-transform active:scale-[0.98]"
            >
              <KeyRound className="w-4 h-4" />
              <span>Access Code দাও</span>
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                playSfx('tap');
                onClose();
                onOpenPayment();
              }}
              className="py-2.5 px-3 rounded-xl border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.2)] bg-[#f4eef2] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold hover:opacity-90 transition-opacity"
            >
              Enroll Now
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-3 rounded-xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#766671] dark:text-[#a3959f] text-xs font-bold hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppNoticeModal({
  open,
  noticeText,
  basePrice,
  onClose,
  onOpenPayment,
  onGoToStore,
}: {
  open: boolean;
  noticeText: string | null;
  basePrice: number | null;
  onClose: () => void;
  onOpenPayment: () => void;
  onGoToStore: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[82] bg-[#0d0a0e]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Official Notice and Offers"
      onClick={onClose}
    >
      <div
        className="animate-sm-pop w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#90507d] dark:text-[#d9a7ca] flex items-center justify-center">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                অফিশিয়াল নোটিশ ও অফার
              </h3>
              <p className="text-[11px] text-[#766671] dark:text-[#a3959f]">
                SAMIUL METHODS · FRPB-27 আপডেট
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
            aria-label="Close notice modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Admin Notice from Supabase */}
        <div className="p-4 rounded-2xl bg-[#ecdfe8]/70 dark:bg-[#2a212b]/80 border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
            Live Admin Announcement
          </div>
          <p className="text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4] leading-relaxed">
            {noticeText
              ? noticeText
              : `FRPB-27 ব্যাচের ১৪টি বিষয়ের পরিপূর্ণ রেকর্ডেড ক্লাস মাত্র ৳${toBanglaDigits(basePrice || 490)}!`}
          </p>
        </div>

        {/* Featured Notice & Book Bundle Visuals */}
        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="rounded-2xl overflow-hidden border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-[#f4eef2] dark:bg-[#0d0a0e]">
            <img
              src="/assets/media/app_notice.jpg"
              alt="FRPB-27 Notice"
              referrerPolicy="no-referrer"
              className="w-full h-36 object-cover"
            />
            <div className="p-3 space-y-2">
              <div className="text-xs font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                SSC 2027 Recorded Batch
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPayment();
                }}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>bKash / Nagad Enroll</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-[#f4eef2] dark:bg-[#0d0a0e]">
            <img
              src="/assets/media/store_bundle.jpg"
              alt="Compact Book Bundle"
              referrerPolicy="no-referrer"
              className="w-full h-36 object-cover"
            />
            <div className="p-3 space-y-2">
              <div className="text-xs font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                SSC 2027 Book Bundle · ৳2250
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToStore();
                }}
                className="w-full py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca]" />
                <span>Book Store দেখো</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
