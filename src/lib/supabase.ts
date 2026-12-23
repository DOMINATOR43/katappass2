import { createClient, type User } from '@supabase/supabase-js';

export const SUPABASE_URL = (
  import.meta.env.VITE_SUPABASE_URL || 'https://uwwkkefgovnrtezzljei.supabase.co'
)
  .trim()
  .replace(/\.supabase\.com(\/|$)/i, '.supabase.co$1')
  .replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV3d2trZWZnb3ZucnRlenpsamVpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4NjMyODcsImV4cCI6MjExMzQzOTI4N30.kxo0iv9Iw2A445L8hB52sqv-IxxvWGhEdJebEwdCTaM'
).trim();

export async function resilientSupabaseFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const urlStr =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  try {
    return await fetch(input, init);
  } catch (directErr) {
    const isStandalone =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as { __SM_STANDALONE__?: boolean }).__SM_STANDALONE__);
    if (!isStandalone && typeof window !== 'undefined' && urlStr.startsWith(SUPABASE_URL)) {
      const proxyUrl = `/api/supabase${urlStr.slice(SUPABASE_URL.length)}`;
      if (input instanceof Request) {
        const cloned = input.clone();
        const bodyBuf =
          !['GET', 'HEAD'].includes(cloned.method.toUpperCase())
            ? await cloned.arrayBuffer()
            : undefined;
        return fetch(proxyUrl, {
          method: cloned.method,
          headers: cloned.headers,
          body: bodyBuf,
          signal: init?.signal ?? cloned.signal,
        });
      }
      return fetch(proxyUrl, init);
    }
    throw directErr;
  }
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
  global: {
    fetch: resilientSupabaseFetch,
  },
});

export interface AppUser {
  id: string;
  name: string;
  email: string;
  whatsapp?: string;
}

export interface UserProfileData {
  nm?: string;
  cls?: string;
  phone?: string;
  school?: string;
  board?: string;
  loc?: string;
  photo?: string;
}

export interface ClassComment {
  n: string;
  t: string;
  ts: number;
}

export interface LastWatched {
  s: string;
  c: number;
  i: number;
}

export interface ExamAttempt {
  title: string;
  score: number;
  total: number;
  pct: number;
  at: number;
}

export interface UserLiveData {
  'sm-vp2': Record<string, number>;
  'sm-last2': LastWatched | null;
  'sm-cm2': Record<string, ClassComment[]>;
  'sm-prof': UserProfileData;
  'sm-study': Record<string, string>;
  'sm-ps': number[];
  'sm-eid': string | null;
  'sm-bm': Record<string, number>;
  'sm-notes': Record<string, string>;
  'sm-exams': ExamAttempt[];
}

export const EMPTY_LIVE_DATA: UserLiveData = {
  'sm-vp2': {},
  'sm-last2': null,
  'sm-cm2': {},
  'sm-prof': {},
  'sm-study': {},
  'sm-ps': [],
  'sm-eid': null,
  'sm-bm': {},
  'sm-notes': {},
  'sm-exams': [],
};

export interface FrpbStatus {
  enrolled: boolean;
  blocked: boolean;
  open: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  completed: number;
  exam_count: number;
  avg_exam: number;
  score: number;
}

export interface SiteClassRow {
  id?: string | number;
  subject: string;
  chapter: number;
  title: string;
  label?: string;
  url: string;
  thumb?: string;
}

export interface StudentPayment {
  id?: string;
  method: string;
  sender: string;
  amount: number;
  trx: string;
  status?: string;
  coupon?: string;
  created_at?: string;
}

export interface StudentReview {
  name: string;
  body: string;
}

export interface StudentMessage {
  id?: number;
  body: string;
  reply?: string;
  created_at?: string;
}

export function mapSupabaseUser(u: User | null): AppUser | null {
  if (!u) return null;
  const meta = (u.user_metadata || {}) as Record<string, string>;
  const name =
    meta.name ||
    meta.full_name ||
    (u.email ? u.email.split('@')[0] : u.phone ? `+${String(u.phone).replace(/^\+/, '')}` : 'Student');
  const email =
    u.email ||
    meta.contact_email ||
    (u.phone ? `+${String(u.phone).replace(/^\+/, '')}` : '');
  return {
    id: u.id,
    name,
    email,
    whatsapp: meta.whatsapp,
  };
}

export function getDeviceId(): string {
  try {
    let d = localStorage.getItem('sm-did');
    if (!d) {
      d =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : String(Math.random()).slice(2) + Date.now();
      localStorage.setItem('sm-did', d);
    }
    return d;
  } catch {
    return 'web-' + Date.now();
  }
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  let token: string | undefined;
  try {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token;
  } catch {
    token = undefined;
  }
  return {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchSiteNotice(): Promise<string | null> {
  try {
    const res = await resilientSupabaseFetch(`${SUPABASE_URL}/rest/v1/rpc/site_notice`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data === 'string' && data.trim() ? data : null;
  } catch {
    return null;
  }
}

export async function fetchSitePrice(): Promise<number | null> {
  try {
    const res = await supabase.rpc('site_price');
    if (!res.error && res.data) return Number(res.data) || null;
    return null;
  } catch {
    return null;
  }
}

export async function fetchSiteClasses(): Promise<SiteClassRow[]> {
  try {
    const res = await supabase.rpc('site_classes');
    if (!res.error && Array.isArray(res.data)) return res.data as SiteClassRow[];
    return [];
  } catch {
    return [];
  }
}

export async function checkCoupon(code: string): Promise<{ ok: boolean; price?: number }> {
  try {
    const res = await supabase.rpc('coupon_check', { p_coupon: code.trim().toUpperCase() });
    if (!res.error && res.data && typeof res.data === 'object') {
      return res.data as { ok: boolean; price?: number };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function registerDevice(): Promise<{ ok: boolean; reason?: string }> {
  try {
    const res = await supabase.rpc('register_device', {
      p_device: getDeviceId(),
      p_label: (navigator.userAgent || '').slice(0, 120),
    });
    if (res.error) return { ok: true };
    if (res.data && typeof res.data === 'object') {
      return res.data as { ok: boolean; reason?: string };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

export async function releaseDevice(): Promise<void> {
  try {
    await supabase.rpc('release_device', { p_device: getDeviceId() });
  } catch {
    // ignore
  }
}

export async function fetchFrpbStatus(): Promise<FrpbStatus> {
  let enrolled = false;
  let blocked = false;
  let open = true;
  try {
    const res = await supabase.rpc('frpb_status');
    if (!res.error && res.data && typeof res.data === 'object') {
      const d = res.data as Partial<FrpbStatus>;
      enrolled = !!d.enrolled;
      blocked = !!d.blocked;
      open = d.open !== false;
    }
  } catch {
    // ignore
  }
  try {
    const manualRes = await supabase.rpc('sm_my_manual_enroll');
    if (!manualRes.error && manualRes.data && typeof manualRes.data === 'object') {
      const md = manualRes.data as { enrolled?: boolean };
      if (md.enrolled) enrolled = true;
    }
  } catch {
    // SQL pack not run yet — safely ignore
  }
  return { enrolled, blocked, open };
}

export async function fetchLeaderboard(): Promise<{
  entries: LeaderboardEntry[];
  needsSql?: boolean;
}> {
  try {
    const res = await supabase.rpc('sm_leaderboard');
    if (res.error) {
      const msg = String(res.error.message || '');
      const needsSql =
        res.error.code === '42883' ||
        res.error.code === 'PGRST202' ||
        /Could not find the function|does not exist/i.test(msg);
      return { entries: [], needsSql };
    }
    if (Array.isArray(res.data)) {
      return { entries: res.data as LeaderboardEntry[] };
    }
    return { entries: [] };
  } catch {
    return { entries: [] };
  }
}

export async function enrollFrpb(code: string): Promise<string> {
  try {
    const res = await supabase.rpc('frpb_enroll', { p_code: code.trim() });
    if (!res.error && typeof res.data === 'string') return res.data;
    return 'error';
  } catch {
    return 'error';
  }
}

export async function trackActivity(progress: number): Promise<void> {
  try {
    await supabase.rpc('track_activity', { p_progress: progress });
  } catch {
    // ignore
  }
}

/* Deep merge utility matching original mix() semantics for live store conflict resolution */
export function mergeLiveValue<T>(a: T, b: T): T {
  if (a == null) return b;
  if (b == null) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b) as T;
  if (Array.isArray(a) && Array.isArray(b)) {
    const isObjArray = [...a, ...b].some((x) => x && typeof x === 'object');
    if (isObjArray) {
      const seen = new Set<string>();
      const out: unknown[] = [];
      for (const item of [...a, ...b]) {
        const rec = item as { at?: number; title?: string };
        const key = `${rec?.at ?? ''}:${rec?.title ?? JSON.stringify(item)}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push(item);
        }
      }
      return out.slice(-30) as T;
    }
    return Array.from(new Set([...a, ...b])) as T;
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const out: Record<string, unknown> = { ...(b as Record<string, unknown>) };
    for (const k of Object.keys(a as Record<string, unknown>)) {
      out[k] = mergeLiveValue(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      );
    }
    return out as T;
  }
  return a;
}

const LIVE_KEYS: (keyof UserLiveData)[] = [
  'sm-vp2',
  'sm-last2',
  'sm-cm2',
  'sm-prof',
  'sm-study',
  'sm-ps',
  'sm-eid',
  'sm-bm',
  'sm-notes',
  'sm-exams',
];

export function readLocalLiveData(userId: string): UserLiveData {
  if (!userId) return { ...EMPTY_LIVE_DATA };
  const safeId = userId.replace(/[^\w.+@-]/g, '_');
  const get = <K extends keyof UserLiveData>(k: K): UserLiveData[K] => {
    try {
      const raw = localStorage.getItem(`${k}@${safeId}`);
      return raw ? (JSON.parse(raw) as UserLiveData[K]) : EMPTY_LIVE_DATA[k];
    } catch {
      return EMPTY_LIVE_DATA[k];
    }
  };
  return {
    'sm-vp2': get('sm-vp2') || {},
    'sm-last2': get('sm-last2') || null,
    'sm-cm2': get('sm-cm2') || {},
    'sm-prof': get('sm-prof') || {},
    'sm-study': get('sm-study') || {},
    'sm-ps': get('sm-ps') || [],
    'sm-eid': get('sm-eid') || null,
    'sm-bm': get('sm-bm') || {},
    'sm-notes': get('sm-notes') || {},
    'sm-exams': get('sm-exams') || [],
  };
}

export function writeLocalLiveData(userId: string, data: UserLiveData): void {
  if (!userId) return;
  const safeId = userId.replace(/[^\w.+@-]/g, '_');
  for (const k of LIVE_KEYS) {
    try {
      const val = data[k];
      if (val != null) localStorage.setItem(`${k}@${safeId}`, JSON.stringify(val));
    } catch {
      // ignore storage quota errors
    }
  }
}

async function writeProgressRow(
  userId: string,
  data: UserLiveData,
  rowKnownToExist?: boolean,
): Promise<{ ok: boolean; error?: string }> {
  // Prefer explicit update/insert to satisfy stricter RLS policies
  if (rowKnownToExist === true) {
    const upd = await supabase.from('progress').update({ data }).eq('user_id', userId);
    if (!upd.error) return { ok: true };
  } else if (rowKnownToExist === false) {
    const ins = await supabase.from('progress').insert({ user_id: userId, data });
    if (!ins.error) return { ok: true };
  }

  const up = await supabase
    .from('progress')
    .upsert({ user_id: userId, data }, { onConflict: 'user_id' });
  if (!up.error) return { ok: true };

  // Final fallback: check existence and update/insert individually
  const check = await supabase
    .from('progress')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (check.error) {
    return { ok: false, error: `${check.error.message} (${check.error.code || 'err'})` };
  }
  if (check.data) {
    const upd = await supabase.from('progress').update({ data }).eq('user_id', userId);
    if (!upd.error) return { ok: true };
    return { ok: false, error: `${upd.error.message} (${upd.error.code || 'err'})` };
  }
  const ins = await supabase.from('progress').insert({ user_id: userId, data });
  if (!ins.error) return { ok: true };
  return { ok: false, error: `${ins.error.message} (${ins.error.code || 'err'})` };
}

export async function syncUserLiveData(
  userId: string,
  localData: UserLiveData,
): Promise<{ data: UserLiveData; synced: boolean; error?: string }> {
  try {
    const safeId = userId.replace(/[^\w.+@-]/g, '_');
    const res = await supabase
      .from('progress')
      .select('data')
      .eq('user_id', userId)
      .maybeSingle();
    if (res.error) {
      return {
        data: localData,
        synced: false,
        error: `${res.error.message} (${res.error.code || 'select'})`,
      };
    }
    const rowExists = Boolean(res.data);
    const cloud = ((res.data?.data as Partial<UserLiveData>) || {}) as Partial<UserLiveData>;
    let lastSnapshot: Partial<UserLiveData> = {};
    try {
      const rawLast = localStorage.getItem(`sm-sync@${safeId}`);
      if (rawLast) lastSnapshot = JSON.parse(rawLast) as Partial<UserLiveData>;
    } catch {
      // ignore
    }

    const merged: UserLiveData = { ...EMPTY_LIVE_DATA };
    for (const k of LIVE_KEYS) {
      const locVal = localData[k];
      const lastVal = lastSnapshot[k] ?? null;
      const cloudVal = cloud[k];
      if (JSON.stringify(locVal) === JSON.stringify(lastVal)) {
        (merged as unknown as Record<string, unknown>)[k] =
          cloudVal !== undefined ? cloudVal : locVal;
      } else {
        (merged as unknown as Record<string, unknown>)[k] = mergeLiveValue(locVal, cloudVal as never);
      }
    }

    writeLocalLiveData(userId, merged);

    if (JSON.stringify(merged) !== JSON.stringify(cloud)) {
      const writeRes = await writeProgressRow(userId, merged, rowExists);
      if (!writeRes.ok) {
        return { data: merged, synced: false, error: writeRes.error };
      }
    }

    try {
      localStorage.setItem(`sm-sync@${safeId}`, JSON.stringify(merged));
    } catch {
      // ignore
    }

    return { data: merged, synced: true };
  } catch (err) {
    return {
      data: localData,
      synced: false,
      error: err instanceof Error ? err.message : 'Sync failed',
    };
  }
}

export async function pushUserLiveData(
  userId: string,
  data: UserLiveData,
): Promise<{ ok: boolean; error?: string }> {
  writeLocalLiveData(userId, data);
  try {
    const safeId = userId.replace(/[^\w.+@-]/g, '_');
    const writeRes = await writeProgressRow(userId, data);
    if (!writeRes.ok) return { ok: false, error: writeRes.error };
    try {
      localStorage.setItem(`sm-sync@${safeId}`, JSON.stringify(data));
    } catch {
      // ignore
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Save failed' };
  }
}

export async function submitPayment(payload: {
  user_id: string;
  method: string;
  sender: string;
  amount: number;
  trx: string;
  coupon?: string;
}): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  try {
    const { data: sessData } = await supabase.auth.getSession();
    const sessionUser = sessData.session?.user;
    if (!sessionUser) {
      return {
        ok: false,
        error: 'তোমার লগইন সেশন পাওয়া যায়নি। অনুগ্রহ করে আবার লগইন করো।',
      };
    }
    const insertRow = {
      user_id: sessionUser.id,
      method: payload.method,
      sender: payload.sender,
      amount: Math.round(payload.amount),
      trx: payload.trx.trim().toUpperCase(),
      ...(payload.coupon ? { coupon: payload.coupon.trim().toUpperCase() } : {}),
    };
    const res = await supabase.from('payments').insert(insertRow);
    if (res.error) {
      const code = res.error.code;
      let msg = res.error.message || 'পেমেন্ট জমা দেওয়া যায়নি।';
      if (code === '23505') {
        msg = 'এই TrxID আগে জমা দেওয়া হয়েছে।';
      } else if (code === '42501') {
        msg = 'পেমেন্ট সাবমিট করতে অনুমোদিত লগইন প্রয়োজন।';
      } else if (code === '22P02' || code === '23514') {
        msg = 'টাকার পরিমাণ বা তথ্য সঠিক ফরম্যাটে নেই।';
      }
      return {
        ok: false,
        duplicate: code === '23505',
        error: msg,
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'নেটওয়ার্ক সমস্যার কারণে পেমেন্ট জমা হয়নি।',
    };
  }
}

export async function fetchMyPayments(userId: string): Promise<StudentPayment[]> {
  try {
    const res = await supabase
      .from('payments')
      .select('method,sender,amount,trx,status,created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (!res.error && Array.isArray(res.data)) {
      return res.data as StudentPayment[];
    }
    return [];
  } catch {
    return [];
  }
}

export async function fetchApprovedReviews(): Promise<{
  reviews: StudentReview[];
  requiresAuth?: boolean;
}> {
  try {
    const res = await supabase
      .from('reviews')
      .select('name,body')
      .eq('approved', true)
      .limit(12);
    if (res.error) {
      return { reviews: [], requiresAuth: res.error.code === '42501' };
    }
    return { reviews: (res.data || []) as StudentReview[] };
  } catch {
    return { reviews: [] };
  }
}

export async function submitReview(payload: {
  user_id: string;
  name: string;
  body: string;
}): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  const res = await supabase.from('reviews').insert(payload);
  if (res.error) {
    return {
      ok: false,
      duplicate: res.error.code === '23505',
      error: res.error.message,
    };
  }
  return { ok: true };
}

export async function fetchMyMessages(): Promise<StudentMessage[]> {
  try {
    const res = await supabase
      .from('messages')
      .select('id,body,reply')
      .order('id', { ascending: false })
      .limit(20);
    if (!res.error && Array.isArray(res.data)) {
      return res.data as StudentMessage[];
    }
    return [];
  } catch {
    return [];
  }
}

export async function sendMessage(body: string): Promise<{ ok: boolean; error?: string }> {
  const res = await supabase.from('messages').insert({ body });
  if (res.error) return { ok: false, error: res.error.message };
  return { ok: true };
}
