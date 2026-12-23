import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  checkGoogleOAuthEnabled,
  formatAuthErrorBn,
  runGoogleOAuthPopup,
} from '../lib/googleOAuth';
import { playSfx } from '../lib/sound';
import type { ToastTone } from './UiPrimitives';

interface SignUpModalProps {
  open: boolean;
  onClose: () => void;
  onSwitchToLogin?: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
}

export function SignUpModal({
  open,
  onClose,
  onSwitchToLogin,
  onToast,
}: SignUpModalProps) {
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [humanChecked, setHumanChecked] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setInfoMsg('');
    setPendingConfirmEmail('');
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

  const handleGoogleSignUp = () => {
    setErrorMsg('');
    setInfoMsg('');
    void runGoogleOAuthPopup({
      googleEnabled,
      onStart: () => setLoading(true),
      onDone: () => setLoading(false),
      onError: triggerError,
      onSuccess: onClose,
      onToast,
      successMessage: 'Google দিয়ে অ্যাকাউন্ট তৈরি ও লগইন সফল হয়েছে!',
    });
  };

  const handleResendConfirmation = async () => {
    if (!pendingConfirmEmail) return;
    setResending(true);
    setErrorMsg('');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: pendingConfirmEmail,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
      },
    });
    setResending(false);
    if (error) {
      triggerError(formatAuthErrorBn(error.message, 'signup'));
      return;
    }
    setInfoMsg('আবারও confirmation link পাঠানো হয়েছে! ইনবক্স ও Spam ফোল্ডার চেক করো।');
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!humanChecked) {
      triggerError('আগে "আমি রোবট নই" বক্সে টিক দাও।');
      return;
    }

    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      triggerError('তোমার পূর্ণ নাম লেখো।');
      return;
    }

    let formattedWa = '';
    if (whatsapp.trim()) {
      const digits = whatsapp.replace(/\D/g, '').replace(/^88/, '');
      if (!/^01[3-9]\d{8}$/.test(digits)) {
        triggerError('সঠিক বাংলাদেশি WhatsApp নম্বর দাও (যেমন: 017XXXXXXXX), অথবা খালি রাখো।');
        return;
      }
      formattedWa = '+88' + digits;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      triggerError('একটি সঠিক ইমেইল ঠিকানা দাও।');
      return;
    }

    if (password.length < 6) {
      triggerError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }

    if (password !== confirmPassword) {
      triggerError('দুইটি পাসওয়ার্ড এক রকম হয়নি।');
      return;
    }

    setLoading(true);
    playSfx('tap');

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin + window.location.pathname,
        data: {
          name: cleanName,
          full_name: cleanName,
          ...(formattedWa ? { whatsapp: formattedWa } : {}),
        },
      },
    });

    setLoading(false);

    if (error) {
      triggerError(formatAuthErrorBn(error.message, 'signup'));
      return;
    }

    // Supabase returns empty identities[] when email is already registered (when email confirmation is ON)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      triggerError('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। নিচে থেকে Login করো।');
      return;
    }

    if (!data.session) {
      setPendingConfirmEmail(cleanEmail);
      setInfoMsg(
        `${cleanEmail}-এ একটি confirmation link পাঠানো হয়েছে। ইনবক্স (বা Spam) খুলে লিংকে ক্লিক করে অ্যাকাউন্ট চালু করো, তারপর Login করো।`,
      );
      playSfx('win');
      return;
    }

    playSfx('login');
    onToast('স্বাগতম! তোমার নতুন অ্যাকাউন্ট তৈরি ও লগইন সম্পন্ন হয়েছে।', 'success');
    onClose();
  };

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[75] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Student Sign Up"
    >
      <div
        key={shakeKey}
        className={`${shakeKey > 0 && errorMsg ? 'animate-sm-shake' : 'animate-sm-pop'} w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl`}
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-[#151016] px-5 sm:px-6 py-4 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] leading-tight">
                Sign Up — নতুন অ্যাকাউন্ট
              </h2>
              <p className="text-[11px] sm:text-xs text-[#766671] dark:text-[#a3959f]">
                FRPB-27 ও সব ফিচার ব্যবহার করতে অ্যাকাউন্ট খোলো
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] shrink-0"
            aria-label="Close sign up modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Google Sign-Up */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] bg-white dark:bg-[#2a212b] hover:bg-[#ecdfe8]/60 dark:hover:bg-[#3a2535] text-[#24171f] dark:text-[#f6f0f4] font-bold text-sm flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
            <span>Google দিয়ে Sign Up করো</span>
          </button>

          <div className="flex items-center gap-3 text-[11px] font-bold text-[#766671] dark:text-[#a3959f]">
            <div className="h-px flex-1 bg-[rgba(90,40,75,0.14)] dark:bg-[rgba(232,205,224,0.14)]" />
            <span>অথবা ইমেইল দিয়ে</span>
            <div className="h-px flex-1 bg-[rgba(90,40,75,0.14)] dark:bg-[rgba(232,205,224,0.14)]" />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300 space-y-2 leading-relaxed">
              <p>{infoMsg}</p>
              {pendingConfirmEmail && (
                <button
                  type="button"
                  onClick={() => void handleResendConfirmation()}
                  disabled={resending}
                  className="inline-flex items-center gap-1.5 font-extrabold underline underline-offset-2 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  <span>{resending ? 'পাঠানো হচ্ছে...' : 'লিংক না পেলে আবার পাঠাও'}</span>
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSignUp} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                পূর্ণ নাম
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="যেমন: তানভীর আহমেদ"
                  required
                  autoComplete="name"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                WhatsApp নম্বর <span className="font-normal opacity-75">(ঐচ্ছিক)</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                <input
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="017XXXXXXXX"
                  autoComplete="tel"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                />
              </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    autoComplete="new-password"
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

              <div>
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-3" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="আবার লিখো"
                    required
                    autoComplete="new-password"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                  />
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-[#f4eef2] dark:bg-[#0d0a0e]/70 cursor-pointer select-none">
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
                className={`w-4 h-4 shrink-0 ${
                  humanChecked ? 'text-emerald-500' : 'text-[#766671] dark:text-[#a3959f]'
                }`}
              />
              <span className="text-xs font-semibold text-[#24171f] dark:text-[#f6f0f4]">
                আমি রোবট নই (Human Verification)
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="sm-btn-sheen w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-bold text-sm transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {loading ? 'অ্যাকাউন্ট তৈরি হচ্ছে...' : 'Create Account'}
            </button>
          </form>

          {onSwitchToLogin && (
            <p className="text-center text-xs text-[#766671] dark:text-[#a3959f] pt-1">
              আগে থেকেই অ্যাকাউন্ট আছে?{' '}
              <button
                type="button"
                onClick={onSwitchToLogin}
                className="font-extrabold text-[#90507d] dark:text-[#d9a7ca] hover:underline"
              >
                Login করো
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
