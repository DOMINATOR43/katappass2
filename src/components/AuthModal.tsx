import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  Smartphone,
  CheckCircle2,
  Loader2,
  KeyRound,
  UserCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  checkGoogleOAuthEnabled,
  formatAuthErrorBn,
  runGoogleOAuthPopup,
} from '../lib/googleOAuth';
import { playSfx } from '../lib/sound';
import type { ToastTone } from './UiPrimitives';

interface AuthModalProps {
  open: boolean;
  promptMessage?: string;
  onClose: () => void;
  onSwitchToSignUp?: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}

const VERIFY_STEPS = [
  'নম্বর যাচাই করা হচ্ছে...',
  'ইমেইল ফরম্যাট নিশ্চিত করা হচ্ছে...',
  'ডিভাইস সেশন প্রস্তুত হচ্ছে...',
  'অ্যাকাউন্টে সংযুক্ত করা হচ্ছে...',
];

export function AuthModal({
  open,
  promptMessage,
  onClose,
  onSwitchToSignUp,
  onToast,
}: AuthModalProps) {
  const [tab, setTab] = useState<'quick' | 'email'>('quick');
  const [emailMode, setEmailMode] = useState<'signin' | 'reset'>('signin');
  const [humanChecked, setHumanChecked] = useState(false);

  const [whatsapp, setWhatsapp] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [verifyStepIdx, setVerifyStepIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setInfoMsg('');
    setVerifyStepIdx(null);
    setEmailMode('signin');
    let cancelled = false;
    void checkGoogleOAuthEnabled().then((val) => {
      if (!cancelled) setGoogleEnabled(val);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const ensureHuman = (): boolean => {
    if (!humanChecked) {
      triggerError('আগে "আমি রোবট নই" বক্সে টিক দাও।');
      return false;
    }
    return true;
  };

  const handleGoogleLogin = () => {
    setErrorMsg('');
    setInfoMsg('');
    void runGoogleOAuthPopup({
      googleEnabled,
      onStart: () => setLoading(true),
      onDone: () => setLoading(false),
      onError: triggerError,
      onSuccess: onClose,
      onToast,
      successMessage: 'Google Sign-In সফল হয়েছে!',
    });
  };

  const handleQuickPhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureHuman()) return;
    setErrorMsg('');

    const digits = whatsapp.replace(/\D/g, '').replace(/^88/, '');
    if (!/^01[3-9]\d{8}$/.test(digits)) {
      triggerError('সঠিক বাংলাদেশি WhatsApp নম্বর দাও (যেমন: 017XXXXXXXX)।');
      return;
    }
    const cleanEmail = contactEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      triggerError('একটি সঠিক যোগাযোগের ইমেইল দাও।');
      return;
    }

    setLoading(true);
    playSfx('tap');

    for (let i = 0; i < VERIFY_STEPS.length; i++) {
      setVerifyStepIdx(i);
      await new Promise((r) => setTimeout(r, 320));
    }

    const { error } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          whatsapp: '+88' + digits,
          contact_email: cleanEmail,
        },
      },
    });

    setLoading(false);
    setVerifyStepIdx(null);

    if (error) {
      triggerError(formatAuthErrorBn(error.message, 'login'));
      return;
    }
    playSfx('login');
    onToast('লগইন সফল হয়েছে!', 'success');
    onClose();
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureHuman()) return;
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('সঠিক ইমেইল দাও।');
      return;
    }

    setLoading(true);
    playSfx('tap');

    if (emailMode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      setLoading(false);
      if (error) {
        triggerError(formatAuthErrorBn(error.message, 'reset'));
      } else {
        setInfoMsg('পাসওয়ার্ড রিসেট লিংক তোমার ইমেইলে পাঠানো হয়েছে।');
      }
      return;
    }

    if (password.length < 6) {
      setLoading(false);
      triggerError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    setLoading(false);
    if (error) {
      triggerError(formatAuthErrorBn(error.message, 'login'));
      return;
    }
    playSfx('login');
    onToast('স্বাগতম! লগইন সফল হয়েছে।', 'success');
    onClose();
  };

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[75] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Student Login"
    >
      <div
        key={shakeKey}
        className={`${shakeKey > 0 && errorMsg ? 'animate-sm-shake' : 'animate-sm-pop'} w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl`}
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-[#151016] px-5 sm:px-6 py-4 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
              Login — SAMIUL METHODS
            </h2>
            <p className="text-[11px] sm:text-xs text-[#766671] dark:text-[#a3959f]">
              {promptMessage || 'তোমার ক্লাস ও প্রগ্রেস লাইভ সিঙ্ক করতে লগইন করো'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] shrink-0"
            aria-label="Close login modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Human Check */}
          <label className="flex items-center gap-3 p-3 rounded-xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-[#f4eef2] dark:bg-[#0d0a0e]/70 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={humanChecked}
              onChange={(e) => {
                setHumanChecked(e.target.checked);
                if (e.target.checked) setErrorMsg('');
              }}
              className="w-4 h-4 rounded accent-[#90507d] dark:accent-[#d9a7ca]"
            />
            <ShieldCheck
              className={`w-4 h-4 ${
                humanChecked ? 'text-emerald-500' : 'text-[#766671] dark:text-[#a3959f]'
              }`}
            />
            <span className="text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4]">
              আমি রোবট নই (Human Verification)
            </span>
          </label>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] bg-white dark:bg-[#2a212b] hover:bg-[#ecdfe8]/60 dark:hover:bg-[#3a2535] text-[#24171f] dark:text-[#f6f0f4] font-bold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.7 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.6c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1C3.3 21.3 7.3 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.3c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3V6.6H1.3C.5 8.2 0 10.1 0 12s.5 3.8 1.3 5.4l4-3.1z"
              />
              <path
                fill="#EA4335"
                d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
              />
            </svg>
            Google দিয়ে চালিয়ে যাও
          </button>

          {/* Login Method Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b]/80">
            <button
              type="button"
              onClick={() => {
                setTab('quick');
                setErrorMsg('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === 'quick'
                  ? 'bg-white dark:bg-[#151016] text-[#24171f] dark:text-[#f6f0f4] shadow-sm'
                  : 'text-[#766671] dark:text-[#a3959f]'
              }`}
            >
              WhatsApp ও ইমেইল
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('email');
                setErrorMsg('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === 'email'
                  ? 'bg-white dark:bg-[#151016] text-[#24171f] dark:text-[#f6f0f4] shadow-sm'
                  : 'text-[#766671] dark:text-[#a3959f]'
              }`}
            >
              Email ও Password
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {infoMsg}
            </div>
          )}

          {tab === 'quick' ? (
            <form onSubmit={handleQuickPhoneLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                  WhatsApp নম্বর
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="017XXXXXXXX"
                    required
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                  যোগাযোগের ইমেইল
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="student@gmail.com"
                    required
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                  />
                </div>
              </div>

              {verifyStepIdx !== null && (
                <div className="p-3 rounded-xl bg-[#ecdfe8]/70 dark:bg-[#2a212b]/70 border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] space-y-1.5">
                  {VERIFY_STEPS.map((step, i) => (
                    <div key={step} className="flex items-center gap-2 text-xs">
                      {i < verifyStepIdx ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : i === verifyStepIdx ? (
                        <Loader2 className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca] animate-spin shrink-0" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-[#766671]/40 dark:border-[#a3959f]/40 shrink-0" />
                      )}
                      <span
                        className={
                          i <= verifyStepIdx
                            ? 'text-[#24171f] dark:text-[#f6f0f4] font-medium'
                            : 'text-[#766671] dark:text-[#a3959f]'
                        }
                      >
                        {step}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="sm-btn-sheen w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {loading ? 'যাচাই হচ্ছে...' : 'লগইন সম্পন্ন করো'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setEmailMode('signin')}
                  className={
                    emailMode === 'signin'
                      ? 'text-[#90507d] dark:text-[#d9a7ca] underline underline-offset-4'
                      : 'text-[#766671] dark:text-[#a3959f]'
                  }
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setEmailMode('reset')}
                  className={
                    emailMode === 'reset'
                      ? 'text-[#90507d] dark:text-[#d9a7ca] underline underline-offset-4'
                      : 'text-[#766671] dark:text-[#a3959f]'
                  }
                >
                  Forgot Password?
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                  ইমেইল
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                  />
                </div>
              </div>

              {emailMode !== 'reset' && (
                <div>
                  <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                    পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="কমপক্ষে ৬ অক্ষর"
                      required
                      autoComplete="current-password"
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 p-0.5 text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4]"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="sm-btn-sheen w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {loading
                  ? 'অপেক্ষা করো...'
                  : emailMode === 'reset'
                    ? 'Reset Link পাঠাও'
                    : 'লগইন করো'}
              </button>
            </form>
          )}

          {onSwitchToSignUp && (
            <p className="text-center text-xs text-[#766671] dark:text-[#a3959f] pt-1">
              নতুন শিক্ষার্থী?{' '}
              <button
                type="button"
                onClick={onSwitchToSignUp}
                className="font-extrabold text-[#90507d] dark:text-[#d9a7ca] hover:underline"
              >
                Sign Up করো
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfileGateModal({
  open,
  initialName,
  initialClass,
  onSave,
}: {
  open: boolean;
  initialName?: string;
  initialClass?: string;
  onSave: (name: string, cls: string) => void;
}) {
  const [nm, setNm] = useState(initialName || '');
  const [cls, setCls] = useState(initialClass || 'SSC 2027');

  useEffect(() => {
    if (open) {
      setNm(initialName || '');
      setCls(initialClass || 'SSC 2027');
    }
  }, [open, initialName, initialClass]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nm.trim() || !cls.trim()) return;
    onSave(nm.trim(), cls.trim());
  };

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[78] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Complete student profile"
    >
      <div className="animate-sm-pop w-full max-w-md rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6">
        <div className="flex items-center gap-2.5 mb-2">
          <UserCheck className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
          <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
            তোমার প্রোফাইল সম্পূর্ণ করো
          </h3>
        </div>
        <p className="text-sm text-[#766671] dark:text-[#a3959f] mb-5">
          প্রথমবার কোর্স বা ড্যাশবোর্ড ব্যবহারের আগে তোমার নাম ও শ্রেণি দাও।
        </p>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              তোমার পূর্ণ নাম
            </label>
            <input
              type="text"
              value={nm}
              onChange={(e) => setNm(e.target.value)}
              placeholder="যেমন: তানভীর আহমেদ"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
              শ্রেণি / ব্যাচ
            </label>
            <select
              value={cls}
              onChange={(e) => setCls(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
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
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-opacity hover:opacity-95"
          >
            সেভ করে এগিয়ে যাও
          </button>
        </form>
      </div>
    </div>
  );
}

export function PasswordResetModal({
  open,
  onClose,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}) {
  const [newPass, setNewPass] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.trim().length < 6) {
      onToast('কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দাও।', 'error');
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPass.trim() });
    setSaving(false);
    if (error) {
      onToast(error.message, 'error');
      return;
    }
    onToast('পাসওয়ার্ড আপডেট হয়েছে।', 'success');
    setNewPass('');
    onClose();
  };

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[80] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reset password"
    >
      <div className="animate-sm-pop w-full max-w-sm rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
            <h3 className="font-bold text-[#24171f] dark:text-[#f6f0f4]">নতুন পাসওয়ার্ড সেট করো</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="নতুন পাসওয়ার্ড (৬+ অক্ষর)"
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm"
          >
            {saving ? 'সেভ হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করো'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DeviceLimitModal({
  reason,
  onClose,
}: {
  reason: string | null;
  onClose: () => void;
}) {
  if (!reason) return null;
  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[82] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Device limit reached"
    >
      <div className="animate-sm-pop w-full max-w-md rounded-2xl bg-white dark:bg-[#151016] border border-rose-200 dark:border-rose-800 shadow-2xl p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
          <Smartphone className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] mb-2">
          ডিভাইস লিমিট পূর্ণ হয়েছে
        </h3>
        <p className="text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed mb-5">
          {reason}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm"
        >
          বুঝেছি
        </button>
      </div>
    </div>
  );
}
