import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase';
import { playSfx } from './sound';
import type { ToastTone } from '../components/UiPrimitives';

export async function checkGoogleOAuthEnabled(): Promise<boolean | null> {
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { external?: { google?: boolean } } | null;
    if (d?.external && typeof d.external.google === 'boolean') {
      return d.external.google;
    }
    return null;
  } catch {
    return null;
  }
}

export async function runGoogleOAuthPopup(opts: {
  googleEnabled: boolean | null;
  onStart: () => void;
  onDone: () => void;
  onError: (msg: string) => void;
  onSuccess: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
  successMessage?: string;
}): Promise<void> {
  const {
    googleEnabled,
    onStart,
    onDone,
    onError,
    onSuccess,
    onToast,
    successMessage = 'Google Sign-In সফল হয়েছে!',
  } = opts;

  playSfx('tap');

  if (googleEnabled === false) {
    onError(
      'Supabase Dashboard-এ Google Sign-In এখনো চালু (Enable) করা হয়নি। Email ও Password দিয়ে চেষ্টা করো অথবা Supabase → Authentication → Providers → Google চালু করো।',
    );
    return;
  }

  // Open blank popup synchronously inside click gesture to prevent popup blockers
  const width = 520;
  const height = 650;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    '',
    'sm_google_oauth',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
  );

  if (!popup) {
    onError('পপ-আপ ব্লক হয়েছে! অনুগ্রহ করে ব্রাউজারে Pop-up allow করে আবার চেষ্টা করো।');
    return;
  }

  popup.document.write(
    '<!doctype html><title>Google Sign-In</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#0d0a0e;color:#f6f0f4;font-family:system-ui,sans-serif"><div>Google Sign-In চালু হচ্ছে...</div></body>',
  );

  onStart();
  const isStandalone = Boolean(
    (window as unknown as { __SM_STANDALONE__?: boolean }).__SM_STANDALONE__,
  );
  const callbackUrl = isStandalone
    ? window.location.href.split('#')[0].split('?')[0]
    : `${window.location.origin}/auth-callback.html`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      skipBrowserRedirect: true,
      redirectTo: callbackUrl,
      queryParams: { prompt: 'select_account' },
    },
  });

  if (error || !data?.url) {
    popup.close();
    onDone();
    onError(
      error?.message ||
        'Google Sign-In শুরু করা যায়নি। Supabase-এ Google Provider চালু আছে কি না নিশ্চিত করো।',
    );
    return;
  }

  let settled = false;
  let closePoll: number | null = null;

  const cleanup = () => {
    window.removeEventListener('message', onMessage);
    if (closePoll !== null) window.clearInterval(closePoll);
  };

  const onMessage = async (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const msg = event.data as { type?: string; hash?: string; search?: string } | null;
    if (!msg || msg.type !== 'SM_SUPABASE_OAUTH') return;

    settled = true;
    cleanup();

    const hashParams = new URLSearchParams((msg.hash || '').replace(/^#/, ''));
    const queryParams = new URLSearchParams((msg.search || '').replace(/^\?/, ''));
    const errDesc =
      hashParams.get('error_description') ||
      queryParams.get('error_description') ||
      hashParams.get('error') ||
      queryParams.get('error');

    if (errDesc) {
      onDone();
      onError(decodeURIComponent(errDesc));
      return;
    }

    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const code = queryParams.get('code');

    try {
      if (accessToken && refreshToken) {
        const { error: sessErr } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessErr) throw sessErr;
      } else if (code) {
        const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exErr) throw exErr;
      } else {
        throw new Error('Google থেকে সেশন টোকেন পাওয়া যায়নি।');
      }
      onDone();
      playSfx('login');
      onToast(successMessage, 'success');
      onSuccess();
    } catch (err) {
      onDone();
      onError(err instanceof Error ? err.message : 'Google সেশন সম্পন্ন করা যায়নি।');
    }
  };

  window.addEventListener('message', onMessage);

  closePoll = window.setInterval(() => {
    if (popup.closed && !settled) {
      cleanup();
      onDone();
    }
  }, 450);

  try {
    popup.location.href = data.url;
  } catch {
    cleanup();
    popup.close();
    onDone();
    onError('Google পেজে নেভিগেট করা যায়নি।');
  }
}

export function formatAuthErrorBn(message: string, context: 'login' | 'signup' | 'reset'): string {
  const m = (message || '').toLowerCase();
  if (m.includes('email not confirmed')) {
    return 'তোমার ইমেইল এখনো confirm করা হয়নি। ইনবক্স (বা Spam) চেক করে confirmation link-এ ক্লিক করো।';
  }
  if (m.includes('invalid login credentials')) {
    return 'ইমেইল বা পাসওয়ার্ড ভুল হয়েছে। নতুন হলে Sign Up করে অ্যাকাউন্ট তৈরি করো।';
  }
  if (m.includes('user already registered') || m.includes('already exists')) {
    return 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে Login করো।';
  }
  if (m.includes('password should be at least')) {
    return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  }
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('over_email_send_rate_limit')) {
    return 'অনেকবার চেষ্টা করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করো।';
  }
  if (m.includes('invalid email') || m.includes('unable to validate email')) {
    return 'একটি সঠিক ইমেইল ঠিকানা দাও।';
  }
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'ইন্টারনেট বা সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। আবার চেষ্টা করো।';
  }
  if (message) return message;
  if (context === 'signup') return 'অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।';
  if (context === 'reset') return 'রিসেট লিংক পাঠানো যায়নি। আবার চেষ্টা করো।';
  return 'লগইন করা যায়নি। আবার চেষ্টা করো।';
}
