import {
  getAuthHeaders,
  resilientSupabaseFetch,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from './supabase';

export const ADMIN_PHONE = '01962538556';

export interface AdminPayment {
  user_id?: string;
  method: string;
  amount: number;
  sender: string;
  trx: string;
  status?: 'pending' | 'approved' | 'rejected';
  created_at?: string;
}

export interface AdminReview {
  user_id: string;
  name: string;
  body: string;
  approved: boolean;
}

export interface AdminNotice {
  body: string;
  on: boolean;
}

export interface AdminPanelResponse {
  ok: boolean;
  message?: string;
  payments: AdminPayment[];
  reviews: AdminReview[];
  notice: AdminNotice;
}

export interface AdminStudent {
  id: string;
  name?: string;
  contact?: string;
  whatsapp?: string;
  email?: string;
  enrolled: boolean;
  manualEnrolled?: boolean;
  blocked: boolean;
  progress?: number;
  last_seen?: string;
}

export interface AdminSession {
  ua: string;
  last: string;
}

export interface AdminUserDetail {
  id: string;
  name?: string;
  email?: string;
  created_at?: string;
  sessions: AdminSession[];
}

export interface AdminActionLog {
  admin: string;
  action: string;
  target: string;
  note?: string;
  at: string;
}

export interface AdminClassItem {
  id: string | number;
  subject: string;
  chapter: number;
  title: string;
  label?: string;
  url: string;
  thumb?: string;
}

export interface AdminCouponItem {
  code: string;
  price: number;
  expires: string;
}

export interface AdminMessageItem {
  id: string | number;
  user_id: string;
  body: string;
  reply?: string;
  at: string;
}

export function normalizeBdDigits(v: string): string {
  return v
    .replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c)))
    .replace(/\D/g, '')
    .replace(/^88/, '');
}

async function callRpc<T>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const headers = await getAuthHeaders();
  const payload = JSON.stringify(body);
  const url = `${SUPABASE_URL}/rest/v1/rpc/${fnName}`;

  let res: Response;
  try {
    res = await resilientSupabaseFetch(url, {
      method: 'POST',
      headers,
      body: payload,
    });
  } catch {
    // Retry once without student Bearer header in case stale auth token triggered browser/gateway rejection
    try {
      res = await resilientSupabaseFetch(url, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
        },
        body: payload,
      });
    } catch {
      throw new Error(
        'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে (Failed to fetch)। ইন্টারনেট/DNS চেক করে পেজটি রিলোড দিয়ে আবার চেষ্টা করো।',
      );
    }
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `HTTP ${res.status} calling ${fnName}`);
  }
  return data as T;
}

export async function callAdminPanel(
  code: string,
  action = 'list',
  id = '',
  value = '',
): Promise<AdminPanelResponse> {
  const d = await callRpc<AdminPanelResponse>('admin_panel', {
    p_code: code,
    p_action: action,
    p_id: id,
    p_value: value,
  });
  if (!d?.ok) throw new Error('Code ভুল অথবা অনুমতি নেই।');
  return d;
}

export async function fetchFrpbAdmin(
  code: string,
  action = 'list',
  id = '',
): Promise<{ ok: boolean; open: boolean; students: AdminStudent[]; hasContacts?: boolean }> {
  const d = await callRpc<{ ok: boolean; open: boolean; students: AdminStudent[] }>(
    'frpb_admin',
    { p_code: code, p_action: action, p_id: id },
  );
  if (!d?.ok) throw new Error('Code ভুল।');

  const students = d.students || [];
  let hasContacts = false;

  try {
    const progressRows = await callRpc<Array<{ contact?: string; progress?: number }>>(
      'admin_students',
      { p_code: code },
    );
    if (Array.isArray(progressRows)) {
      for (const s of progressRows) {
        if (!s.contact) continue;
        const match = students.find((x) => x.contact === s.contact);
        if (match) match.progress = s.progress;
      }
    }
  } catch {
    // optional RPC
  }

  try {
    const contacts = await callRpc<Array<{ id: string; whatsapp?: string; email?: string }>>(
      'admin_contacts',
      { p_code: code },
    );
    if (Array.isArray(contacts)) {
      hasContacts = true;
      for (const u of contacts) {
        const match = students.find((x) => x.id === u.id);
        if (match) {
          match.whatsapp = u.whatsapp;
          match.email = u.email;
        }
      }
    }
  } catch {
    // optional RPC
  }

  try {
    const manualRes = await callRpc<{
      ok: boolean;
      items?: Array<{ user_id: string; enrolled: boolean }>;
    }>('admin_manual_enroll_list', { p_code: code });
    if (manualRes?.ok && Array.isArray(manualRes.items)) {
      const granted = new Set(
        manualRes.items.filter((m) => m.enrolled).map((m) => String(m.user_id)),
      );
      for (const st of students) {
        if (granted.has(String(st.id))) {
          st.manualEnrolled = true;
          st.enrolled = true;
        }
      }
    }
  } catch {
    // optional RPC (available after running export/supabase_pack.sql)
  }

  return { ok: true, open: d.open, students, hasContacts };
}

export async function fetchAdminUserDetails(
  code: string,
): Promise<Record<string, AdminUserDetail>> {
  const d = await callRpc<{ ok: boolean; users: AdminUserDetail[] }>('admin_user_detail', {
    p_code: code,
  });
  if (!d?.ok) throw new Error('admin_user_detail unavailable');
  return Object.fromEntries((d.users || []).map((u) => [String(u.id), u]));
}

export async function logoutAdminUser(code: string, userId: string): Promise<void> {
  const d = await callRpc<{ ok: boolean }>('admin_logout_user', {
    p_code: code,
    p_user: String(userId),
  });
  if (!d?.ok) throw new Error('Logout করা যায়নি।');
}

export async function fetchAdminLogs(code: string): Promise<AdminActionLog[]> {
  const d = await callRpc<{ ok: boolean; logs: AdminActionLog[] }>('admin_log_list', {
    p_code: code,
  });
  if (!d?.ok) throw new Error('Log পাওয়া যায়নি।');
  return d.logs || [];
}

export async function addAdminLog(
  code: string,
  admin: string,
  action: string,
  target: string,
  note = '',
): Promise<void> {
  await callRpc<{ ok: boolean }>('admin_log_add', {
    p_code: code,
    p_admin: admin,
    p_action: action,
    p_target: String(target),
    p_note: note,
  });
}

export async function callAdminClass(
  code: string,
  action: 'list' | 'add' | 'del',
  args: Record<string, unknown> = {},
): Promise<{ ok: boolean; items: AdminClassItem[] }> {
  const d = await callRpc<{ ok: boolean; items: AdminClassItem[] }>('admin_class', {
    p_code: code,
    p_action: action,
    p_args: args,
  });
  if (!d?.ok) throw new Error('Class operation failed');
  return d;
}

export async function callAdminCoupon(
  code: string,
  action: 'list' | 'price' | 'add' | 'del',
  args: Record<string, unknown> = {},
): Promise<{ ok: boolean; price: number; items: AdminCouponItem[] }> {
  const d = await callRpc<{ ok: boolean; price: number; items: AdminCouponItem[] }>(
    'admin_coupon',
    { p_code: code, p_action: action, p_args: args },
  );
  if (!d?.ok) throw new Error('Coupon operation failed');
  return d;
}

export async function callAdminMessages(
  code: string,
  action: 'list' | 'reply',
  args: Record<string, unknown> = {},
): Promise<{ ok: boolean; items: AdminMessageItem[] }> {
  const d = await callRpc<{ ok: boolean; items: AdminMessageItem[] }>('admin_msg', {
    p_code: code,
    p_action: action,
    p_args: args,
  });
  if (!d?.ok) throw new Error('Message operation failed');
  return d;
}

export function isSqlPackMissingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /HTTP 404|PGRST202|Could not find the function|does not exist|42883/i.test(msg);
}

export async function callAdminManualEnroll(
  code: string,
  userId: string,
  enroll: boolean,
  note = 'manual',
): Promise<{ ok: boolean; enrolled: boolean }> {
  const d = await callRpc<{ ok: boolean; enrolled: boolean; error?: string }>(
    'admin_manual_enroll',
    { p_code: code, p_user_id: userId, p_enroll: enroll, p_note: note },
  );
  if (!d?.ok) throw new Error(d?.error || 'Manual enroll failed');
  return d;
}

export async function callAdminBroadcast(
  code: string,
  body: string,
  target: 'all' | 'enrolled' | 'free',
): Promise<{ ok: boolean; count: number; target: string }> {
  const d = await callRpc<{ ok: boolean; count: number; target: string; error?: string }>(
    'admin_broadcast_message',
    { p_code: code, p_body: body, p_target: target },
  );
  if (!d?.ok) throw new Error(d?.error || 'Broadcast failed');
  return d;
}

export async function transliterateBanglishToBangla(text: string): Promise<string> {
  const words = text.trim().split(/\s+/);
  const mapped = await Promise.all(
    words.map(async (t) => {
      if (!/[a-z]/i.test(t)) return t;
      const res = await fetch(
        `https://inputtools.google.com/request?itc=bn-t-i0-und&num=1&text=${encodeURIComponent(
          t.toLowerCase(),
        )}`,
      );
      const d = await res.json();
      if (d?.[0] !== 'SUCCESS') throw new Error('Transliteration failed');
      return d[1][0][1][0] as string;
    }),
  );
  return mapped.join(' ');
}

export function parseDeviceUA(ua?: string): string {
  if (!ua) return 'অজানা device';
  const model = (ua.match(/Android [^;)]*; ([^;)]+?)(?: Build|\))/) || [])[1];
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows PC'
          : /Mac OS/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'অজানা device';
  const br = /FBAN|FBAV/.test(ua)
    ? 'Facebook app'
    : /Edg/.test(ua)
      ? 'Edge'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /OPR/.test(ua)
          ? 'Opera'
          : /Firefox|FxiOS/.test(ua)
            ? 'Firefox'
            : /Chrome|CriOS/.test(ua)
              ? 'Chrome'
              : /Safari/.test(ua)
                ? 'Safari'
                : '';
  return [os, model && model !== 'K' && model !== 'wv' ? model : '', br]
    .filter(Boolean)
    .join(', ');
}

export function exportCsv(filename: string, rows: Array<Array<unknown>>): void {
  const cell = (v: unknown) => {
    let t = String(v ?? '');
    if (/^[=+\-@]/.test(t)) t = "'" + t;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const blob = new Blob(
    ['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')],
    { type: 'text/csv;charset=utf-8' },
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
