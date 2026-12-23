import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  Unlock,
  Smartphone,
  LogOut,
  Plus,
  Trash2,
  Sparkles,
  Megaphone,
  Tag,
  MessageSquare,
  Send,
  History,
  BarChart3,
  Image as ImageIcon,
  X,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Users,
  Pencil,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  ADMIN_PHONE,
  normalizeBdDigits,
  callAdminPanel,
  fetchFrpbAdmin,
  fetchAdminUserDetails,
  logoutAdminUser,
  fetchAdminLogs,
  addAdminLog,
  callAdminClass,
  callAdminCoupon,
  callAdminMessages,
  callAdminManualEnroll,
  callAdminBroadcast,
  isSqlPackMissingError,
  transliterateBanglishToBangla,
  parseDeviceUA,
  exportCsv,
  type AdminPayment,
  type AdminReview,
  type AdminNotice,
  type AdminStudent,
  type AdminUserDetail,
  type AdminActionLog,
  type AdminClassItem,
  type AdminCouponItem,
  type AdminMessageItem,
} from '../lib/adminApi';
import { getBaseSubjects, toBanglaDigits } from '../data/courses';
import { supabase, SUPABASE_URL } from '../lib/supabase';
import { playSfx } from '../lib/sound';
import type { DialogRequest, ToastTone } from './UiPrimitives';

interface AdminPanelProps {
  onToast: (msg: string, tone?: ToastTone) => void;
  onRequestDialog: (req: DialogRequest) => void;
  onSiteDataUpdated: () => void;
}

type AdminTab =
  | 'transactions'
  | 'students'
  | 'classes'
  | 'coupons'
  | 'reviews'
  | 'messages';

type StudentFilter =
  | 'all'
  | 'enrolled'
  | 'free'
  | 'blocked'
  | 'active7'
  | 'highprog'
  | 'hascontact';

const SUBJECT_KEYS = Object.keys(getBaseSubjects());

export function AdminPanel({
  onToast,
  onRequestDialog,
  onSiteDataUpdated,
}: AdminPanelProps) {
  const [phoneInput, setPhoneInput] = useState(ADMIN_PHONE);
  const [codeInput, setCodeInput] = useState('');
  const [adminCode, setAdminCode] = useState<string>(() => {
    try {
      return sessionStorage.getItem('sm-admin-code') || '';
    } catch {
      return '';
    }
  });
  const [adminIdentity, setAdminIdentity] = useState<string>(() => {
    try {
      return sessionStorage.getItem('sm-admin-who') || '';
    } catch {
      return '';
    }
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authShakeKey, setAuthShakeKey] = useState(0);
  const [showCode, setShowCode] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('transactions');
  const [loadingData, setLoadingData] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);

  // Live Supabase datasets
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [notice, setNotice] = useState<AdminNotice>({ body: '', on: false });
  const [frpbOpen, setFrpbOpen] = useState(true);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [userDetails, setUserDetails] = useState<Record<string, AdminUserDetail>>({});
  const [classes, setClasses] = useState<AdminClassItem[]>([]);
  const [basePrice, setBasePrice] = useState<number>(490);
  const [coupons, setCoupons] = useState<AdminCouponItem[]>([]);
  const [messages, setMessages] = useState<AdminMessageItem[]>([]);
  const [logs, setLogs] = useState<AdminActionLog[]>([]);

  // Filters & Modals
  const [txSearch, setTxSearch] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [stSearch, setStSearch] = useState('');
  const [stFilter, setStFilter] = useState<StudentFilter>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [showRevenueModal, setShowRevenueModal] = useState(false);

  // Class Form
  const [clsSub, setClsSub] = useState(SUBJECT_KEYS[0] || 'Physics');
  const [clsChap, setClsChap] = useState('1');
  const [clsTitle, setClsTitle] = useState('');
  const [clsLabel, setClsLabel] = useState('');
  const [clsUrl, setClsUrl] = useState('');
  const [clsThumb, setClsThumb] = useState('');
  const [editingClassId, setEditingClassId] = useState<string | number | null>(null);
  const [savingClass, setSavingClass] = useState(false);
  const [clsSearch, setClsSearch] = useState('');
  const [clsSubFilter, setClsSubFilter] = useState<string>('all');
  const [translitLoading, setTranslitLoading] = useState(false);
  const thumbFileRef = useRef<HTMLInputElement>(null);
  const classFormRef = useRef<HTMLFormElement>(null);

  // Coupon & Price Forms
  const [priceDraft, setPriceDraft] = useState('490');
  const [cpnCode, setCpnCode] = useState('');
  const [cpnPrice, setCpnPrice] = useState('');
  const [cpnExpires, setCpnExpires] = useState('');

  // Notice Form
  const [noticeBodyDraft, setNoticeBodyDraft] = useState('');
  const [noticeOnDraft, setNoticeOnDraft] = useState(false);

  // Message Reply Drafts & Broadcast
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'enrolled' | 'free'>('all');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [manualEnrollBusyId, setManualEnrollBusyId] = useState<string | null>(null);

  const loadAllAdminData = useCallback(
    async (code: string, silent = false) => {
      if (!code) return;
      if (!silent) setLoadingData(true);
      try {
        const [panelRes, frpbRes, clsRes, cpnRes, msgRes, logRes, detailRes] =
          await Promise.allSettled([
            callAdminPanel(code, 'list'),
            fetchFrpbAdmin(code, 'list'),
            callAdminClass(code, 'list'),
            callAdminCoupon(code, 'list'),
            callAdminMessages(code, 'list'),
            fetchAdminLogs(code),
            fetchAdminUserDetails(code),
          ]);

        if (panelRes.status === 'fulfilled') {
          setPayments(panelRes.value.payments || []);
          setReviews(panelRes.value.reviews || []);
          const nt = panelRes.value.notice || { body: '', on: false };
          setNotice(nt);
          setNoticeBodyDraft(nt.body || '');
          setNoticeOnDraft(!!nt.on);
        } else {
          throw new Error(panelRes.reason?.message || 'Admin authentication invalid');
        }

        if (frpbRes.status === 'fulfilled') {
          setFrpbOpen(frpbRes.value.open);
          setStudents(frpbRes.value.students || []);
        }
        if (clsRes.status === 'fulfilled') {
          setClasses(clsRes.value.items || []);
        }
        if (cpnRes.status === 'fulfilled') {
          setBasePrice(cpnRes.value.price || 490);
          setPriceDraft(String(cpnRes.value.price || 490));
          setCoupons(cpnRes.value.items || []);
        }
        if (msgRes.status === 'fulfilled') {
          setMessages(msgRes.value.items || []);
        }
        if (logRes.status === 'fulfilled') {
          setLogs(logRes.value || []);
        }
        if (detailRes.status === 'fulfilled') {
          setUserDetails(detailRes.value || {});
        }
      } catch (err) {
        onToast(
          err instanceof Error ? err.message : 'অ্যাডমিন ডাটা লোড করা যায়নি।',
          'error',
        );
      } finally {
        if (!silent) setLoadingData(false);
      }
    },
    [onToast],
  );

  useEffect(() => {
    if (!adminCode) return;
    void loadAllAdminData(adminCode);

    const channel = supabase
      .channel('sm-admin-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments' },
        () => void loadAllAdminData(adminCode, true),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reviews' },
        () => void loadAllAdminData(adminCode, true),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => void loadAllAdminData(adminCode, true),
      )
      .subscribe((status) => {
        setRealtimeLive(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [adminCode, loadAllAdminData]);

  const triggerAuthError = (msg: string) => {
    setAuthError(msg);
    setAuthShakeKey((k) => k + 1);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const digits = normalizeBdDigits(phoneInput);
    if (digits !== ADMIN_PHONE) {
      triggerAuthError('অনুমোদিত অ্যাডমিন মোবাইল নম্বর নয়।');
      return;
    }
    const cleanCode = codeInput.trim();
    if (!cleanCode) {
      triggerAuthError('Admin Code দাও।');
      return;
    }

    setAuthLoading(true);
    try {
      await callAdminPanel(cleanCode, 'list');
      try {
        sessionStorage.setItem('sm-admin-code', cleanCode);
      } catch {
        // ignore
      }
      setAdminCode(cleanCode);
      playSfx('login');
      onToast('অ্যাডমিন প্যানেল আনলক হয়েছে!', 'success');
    } catch (err) {
      triggerAuthError(err instanceof Error ? err.message : 'Code ভুল অথবা অনুমতি নেই।');
    } finally {
      setAuthLoading(false);
    }
  };

  const selectAdminPersona = (name: string) => {
    setAdminIdentity(name);
    try {
      sessionStorage.setItem('sm-admin-who', name);
    } catch {
      // ignore
    }
    playSfx('win');
    try {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(`Welcome back, ${name}`);
        u.rate = 1;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // ignore
    }
  };

  const handleAdminSignOut = () => {
    setAdminCode('');
    setAdminIdentity('');
    try {
      sessionStorage.removeItem('sm-admin-code');
      sessionStorage.removeItem('sm-admin-who');
    } catch {
      // ignore
    }
  };

  // KPI & Chart Computations
  const approvedPayments = useMemo(
    () => payments.filter((p) => p.status === 'approved'),
    [payments],
  );
  const totalRevenue = useMemo(
    () => approvedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [approvedPayments],
  );
  const pendingCount = useMemo(
    () => payments.filter((p) => !p.status || p.status === 'pending').length,
    [payments],
  );
  const enrolledCount = useMemo(
    () => students.filter((s) => s.enrolled && !s.blocked).length,
    [students],
  );
  const unrepliedCount = useMemo(
    () => messages.filter((m) => !m.reply).length,
    [messages],
  );

  // Duplicate TrxIDs
  const duplicateTrxSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of payments) {
      const t = (p.trx || '').trim().toUpperCase();
      if (t) counts.set(t, (counts.get(t) || 0) + 1);
    }
    return new Set([...counts.entries()].filter(([, c]) => c > 1).map(([k]) => k));
  }, [payments]);

  // 6-month Revenue series
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; total: number; count: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      months.push({ key, label, total: 0, count: 0 });
    }
    for (const p of approvedPayments) {
      const mk = (p.created_at || '').slice(0, 7);
      const slot = months.find((m) => m.key === mk);
      if (slot) {
        slot.total += Number(p.amount) || 0;
        slot.count += 1;
      }
    }
    return months;
  }, [approvedPayments]);

  const maxMonthRev = Math.max(1, ...monthlySeries.map((m) => m.total));

  // Filtered Transactions
  const filteredPayments = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return payments.filter((p) => {
      const st = p.status || 'pending';
      if (txFilter !== 'all' && st !== txFilter) return false;
      if (!q) return true;
      return (
        (p.trx || '').toLowerCase().includes(q) ||
        (p.sender || '').toLowerCase().includes(q) ||
        (p.method || '').toLowerCase().includes(q)
      );
    });
  }, [payments, txFilter, txSearch]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    const q = stSearch.trim().toLowerCase();
    const sevenDaysAgo = Date.now() - 7 * 86400000;
    return students.filter((s) => {
      if (stFilter === 'enrolled' && !s.enrolled) return false;
      if (stFilter === 'free' && s.enrolled) return false;
      if (stFilter === 'blocked' && !s.blocked) return false;
      if (
        stFilter === 'active7' &&
        (!s.last_seen || new Date(s.last_seen).getTime() < sevenDaysAgo)
      ) {
        return false;
      }
      if (stFilter === 'highprog' && (s.progress || 0) < 50) return false;
      if (stFilter === 'hascontact' && !s.whatsapp && !s.email && !s.contact) return false;
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.contact || '').toLowerCase().includes(q) ||
        (s.whatsapp || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      );
    });
  }, [students, stFilter, stSearch]);

  // Payment Actions
  const handlePaymentAction = async (
    p: AdminPayment,
    action: 'approve' | 'pending' | 'reject',
  ) => {
    if (action === 'reject') {
      onRequestDialog({
        mode: 'prompt',
        title: 'পেমেন্ট রিজেক্ট কারণ',
        message: `TrxID: ${p.trx} রিজেক্ট করার কারণ লিখুন:`,
        placeholder: 'যেমন: সঠিক TrxID পাওয়া যায়নি',
        confirmLabel: 'Reject করুন',
        danger: true,
        onConfirm: async (reason) => {
          try {
            await callAdminPanel(adminCode, 'reject', p.trx, reason || '');
            await addAdminLog(
              adminCode,
              adminIdentity || 'Admin',
              'reject_payment',
              p.trx,
              reason || '',
            );
            playSfx('tap');
            onToast(`TrxID ${p.trx} রিজেক্ট করা হয়েছে।`, 'info');
            await loadAllAdminData(adminCode, true);
          } catch (err) {
            onToast(err instanceof Error ? err.message : 'Action failed', 'error');
          }
        },
      });
      return;
    }

    try {
      await callAdminPanel(adminCode, action, p.trx);
      await addAdminLog(
        adminCode,
        adminIdentity || 'Admin',
        `${action}_payment`,
        p.trx,
      );
      playSfx(action === 'approve' ? 'win' : 'tap');
      onToast(
        action === 'approve'
          ? `TrxID ${p.trx} অনুমোদিত হয়েছে!`
          : `TrxID ${p.trx} pending করা হয়েছে।`,
        action === 'approve' ? 'success' : 'info',
      );
      await loadAllAdminData(adminCode, true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  // FRPB Toggle & Student Block/Unblock
  const handleToggleFrpbOpen = async () => {
    try {
      const action = frpbOpen ? 'close' : 'open';
      const res = await fetchFrpbAdmin(adminCode, action);
      setFrpbOpen(res.open);
      await addAdminLog(adminCode, adminIdentity || 'Admin', `frpb_${action}`, 'FRPB-27');
      onSiteDataUpdated();
      onToast(res.open ? 'FRPB-27 এনরোলমেন্ট খোলা হয়েছে।' : 'FRPB-27 এনরোলমেন্ট বন্ধ করা হয়েছে।', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  const handleToggleStudentBlock = async (st: AdminStudent) => {
    const action = st.blocked ? 'unblock' : 'block';
    try {
      await fetchFrpbAdmin(adminCode, action, st.id);
      await addAdminLog(adminCode, adminIdentity || 'Admin', `${action}_student`, st.id);
      playSfx('tap');
      onToast(st.blocked ? 'শিক্ষার্থী আনব্লক হয়েছে।' : 'শিক্ষার্থী ব্লক করা হয়েছে।', 'info');
      await loadAllAdminData(adminCode, true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed', 'error');
    }
  };

  const handleToggleManualEnroll = async (st: AdminStudent) => {
    const nextEnroll = !st.enrolled;
    setManualEnrollBusyId(st.id);
    try {
      await callAdminManualEnroll(
        adminCode,
        st.id,
        nextEnroll,
        nextEnroll ? `Manual grant by ${adminIdentity || 'Admin'}` : 'Manual revoke',
      );
      await addAdminLog(
        adminCode,
        adminIdentity || 'Admin',
        nextEnroll ? 'manual_enroll' : 'manual_unenroll',
        st.id,
      );
      playSfx(nextEnroll ? 'win' : 'tap');
      onToast(
        nextEnroll
          ? 'TrxID ছাড়াই শিক্ষার্থীকে ম্যানুয়ালি এনরোল করা হয়েছে!'
          : 'ম্যানুয়াল এনরোলমেন্ট বাতিল করা হয়েছে।',
        'success',
      );
      await loadAllAdminData(adminCode, true);
    } catch (err) {
      if (isSqlPackMissingError(err)) {
        onToast('আগে Supabase SQL Editor-এ export/supabase_pack.sql রান করুন।', 'error');
      } else {
        onToast(err instanceof Error ? err.message : 'Manual enroll failed', 'error');
      }
    } finally {
      setManualEnrollBusyId(null);
    }
  };

  const handleForceLogoutStudent = (userId: string) => {
    onRequestDialog({
      mode: 'confirm',
      title: 'ডিভাইস সেশন লগআউট',
      message: 'এই শিক্ষার্থীর সকল সক্রিয় ডিভাইস থেকে লগআউট করতে চান?',
      confirmLabel: 'হ্যাঁ, লগআউট করুন',
      danger: true,
      onConfirm: async () => {
        try {
          await logoutAdminUser(adminCode, userId);
          await addAdminLog(adminCode, adminIdentity || 'Admin', 'force_logout', userId);
          onToast('শিক্ষার্থীকে সকল ডিভাইস থেকে লগআউট করা হয়েছে।', 'success');
          await loadAllAdminData(adminCode, true);
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Logout failed', 'error');
        }
      },
    });
  };

  // Class Manager Handlers
  const handleThumbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const targetW = 640;
        const targetH = 360;
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, (targetW - w) / 2, (targetH - h) / 2, w, h);
          setClsThumb(canvas.toDataURL('image/jpeg', 0.8));
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateThumb = () => {
    const subj = getBaseSubjects()[clsSub];
    const g0 = subj?.g[0] || '#90507d';
    const g1 = subj?.g[1] || '#2a212b';
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, g0);
    grad.addColorStop(1, g1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 360);

    // Subtle geometric accent rings
    ctx.strokeStyle = 'rgba(232,205,224,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(540, 75, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(540, 75, 155, 0, Math.PI * 2);
    ctx.stroke();

    // Watermark symbol
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.font = 'bold 120px sans-serif';
    ctx.fillText(subj?.ic || '✦', 475, 295);

    // Brand label
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('SAMIUL METHODS · FRPB-27', 42, 54);

    // Subject & Chapter badge
    ctx.fillStyle = '#d5a3c6';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(
      `${subj?.bn || clsSub}  •  অধ্যায় ${toBanglaDigits(clsChap || '1')}`,
      42,
      115,
    );

    // Chapter Title (wrapped up to 2 lines)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    const titleText = clsTitle.trim() || `${clsSub} Recorded Class`;
    const words = titleText.split(/\s+/);
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      const candidate = line1 ? `${line1} ${w}` : w;
      if (ctx.measureText(candidate).width <= 520 && !line2) {
        line1 = candidate;
      } else {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    ctx.fillText(line1, 42, 185);
    if (line2) ctx.fillText(line2, 42, 232);

    // Part Label footer pill
    const partText = clsLabel.trim() || 'HD Recorded Lecture';
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(42, 276, Math.min(340, ctx.measureText(partText).width + 44), 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(partText, 60, 303);

    setClsThumb(canvas.toDataURL('image/jpeg', 0.86));
    playSfx('win');
    onToast('ক্লাস থাম্বনেইল তৈরি হয়েছে!', 'success');
  };

  const handleTransliterate = async () => {
    if (!clsTitle.trim()) return;
    setTranslitLoading(true);
    try {
      const bn = await transliterateBanglishToBangla(clsTitle);
      setClsTitle(bn);
      playSfx('tap');
    } catch {
      onToast('বাংলা রূপান্তর সার্ভারে সমস্যা হয়েছে।', 'error');
    } finally {
      setTranslitLoading(false);
    }
  };

  const handleStartEditClass = (item: AdminClassItem) => {
    setEditingClassId(item.id);
    setClsSub(item.subject || SUBJECT_KEYS[0] || 'Physics');
    setClsChap(String(item.chapter ?? 0));
    setClsTitle(item.title || '');
    setClsLabel(item.label || '');
    setClsUrl(item.url || '');
    setClsThumb(item.thumb || '');
    playSfx('tap');
    requestAnimationFrame(() => {
      classFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleCancelEditClass = () => {
    setEditingClassId(null);
    setClsTitle('');
    setClsLabel('');
    setClsUrl('');
    setClsThumb('');
    playSfx('tap');
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsUrl.trim() || savingClass) return;
    setSavingClass(true);
    const payload = {
      subject: clsSub,
      chapter: Number(clsChap) || 0,
      title: clsTitle.trim(),
      label: clsLabel.trim(),
      url: clsUrl.trim(),
      thumb: clsThumb,
    };
    try {
      if (editingClassId !== null) {
        const oldId = editingClassId;
        // Add updated copy first so the original class is never lost if adding fails.
        const addedRes = await callAdminClass(adminCode, 'add', payload);
        let finalItems = addedRes.items || [];
        let deleteWarn = false;
        try {
          const delRes = await callAdminClass(adminCode, 'del', { id: oldId });
          finalItems = delRes.items || finalItems;
        } catch {
          deleteWarn = true;
        }
        setClasses(finalItems);
        await addAdminLog(
          adminCode,
          adminIdentity || 'Admin',
          'edit_class',
          `${clsSub} Ch-${clsChap}`,
        );
        setEditingClassId(null);
        setClsTitle('');
        setClsLabel('');
        setClsUrl('');
        setClsThumb('');
        onSiteDataUpdated();
        playSfx('win');
        onToast(
          deleteWarn
            ? 'নতুন আপডেট সেভ হয়েছে, তবে পুরোনো কপিটি ম্যানুয়ালি ডিলিট করুন।'
            : 'ক্লাস সফলভাবে আপডেট হয়েছে!',
          deleteWarn ? 'info' : 'success',
        );
      } else {
        const res = await callAdminClass(adminCode, 'add', payload);
        setClasses(res.items || []);
        await addAdminLog(adminCode, adminIdentity || 'Admin', 'add_class', `${clsSub} Ch-${clsChap}`);
        setClsTitle('');
        setClsLabel('');
        setClsUrl('');
        setClsThumb('');
        onSiteDataUpdated();
        playSfx('win');
        onToast('নতুন ক্লাস লাইভ স্টোরে যোগ হয়েছে!', 'success');
      }
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : editingClassId !== null
            ? 'Class update failed'
            : 'Class add failed',
        'error',
      );
    } finally {
      setSavingClass(false);
    }
  };

  const handleDeleteClass = (item: AdminClassItem) => {
    onRequestDialog({
      mode: 'confirm',
      title: 'ক্লাস ডিলিট নিশ্চিতকরণ',
      message: `${item.subject} (${item.title || item.label}) ক্লাসটি মুছে ফেলতে চান?`,
      confirmLabel: 'ডিলিট করুন',
      danger: true,
      onConfirm: async () => {
        try {
          const res = await callAdminClass(adminCode, 'del', { id: item.id });
          setClasses(res.items || []);
          if (editingClassId === item.id) {
            setEditingClassId(null);
            setClsTitle('');
            setClsLabel('');
            setClsUrl('');
            setClsThumb('');
          }
          await addAdminLog(adminCode, adminIdentity || 'Admin', 'del_class', String(item.id));
          onSiteDataUpdated();
          onToast('ক্লাস মুছে ফেলা হয়েছে।', 'info');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
        }
      },
    });
  };

  // Coupons & Price
  const handleSaveBasePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(priceDraft);
    if (!num || num <= 0) return;
    try {
      const res = await callAdminCoupon(adminCode, 'price', { price: num });
      setBasePrice(res.price);
      await addAdminLog(adminCode, adminIdentity || 'Admin', 'update_price', String(num));
      onSiteDataUpdated();
      playSfx('win');
      onToast(`কোর্স ফি ৳${num} সেট করা হয়েছে।`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Price update failed', 'error');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpnCode.trim() || !cpnPrice) return;
    try {
      const res = await callAdminCoupon(adminCode, 'add', {
        code: cpnCode.trim().toUpperCase(),
        price: Number(cpnPrice),
        expires: cpnExpires || undefined,
      });
      setCoupons(res.items || []);
      await addAdminLog(adminCode, adminIdentity || 'Admin', 'add_coupon', cpnCode.toUpperCase());
      setCpnCode('');
      setCpnPrice('');
      setCpnExpires('');
      playSfx('win');
      onToast('কুপন তৈরি হয়েছে!', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Coupon add failed', 'error');
    }
  };

  const handleDeleteCoupon = async (codeStr: string) => {
    try {
      const res = await callAdminCoupon(adminCode, 'del', { code: codeStr });
      setCoupons(res.items || []);
      await addAdminLog(adminCode, adminIdentity || 'Admin', 'del_coupon', codeStr);
      onToast('কুপন মুছে ফেলা হয়েছে।', 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Coupon delete failed', 'error');
    }
  };

  // Reviews & Notice
  const handleReviewAction = async (
    rv: AdminReview,
    action: 'rv_on' | 'rv_off' | 'rv_del',
  ) => {
    try {
      await callAdminPanel(adminCode, action, rv.user_id);
      await addAdminLog(adminCode, adminIdentity || 'Admin', action, rv.name);
      onSiteDataUpdated();
      onToast('রিভিউ আপডেট হয়েছে।', 'success');
      await loadAllAdminData(adminCode, true);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Review update failed', 'error');
    }
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = JSON.stringify({ body: noticeBodyDraft.trim(), on: noticeOnDraft });
      await callAdminPanel(adminCode, 'notice', '', payload);
      await addAdminLog(adminCode, adminIdentity || 'Admin', 'update_notice', noticeOnDraft ? 'ON' : 'OFF');
      setNotice({ body: noticeBodyDraft.trim(), on: noticeOnDraft });
      onSiteDataUpdated();
      playSfx('win');
      onToast('সাইট নোটিশ আপডেট হয়েছে!', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Notice update failed', 'error');
    }
  };

  // Reply Student Message
  const handleReplyMessage = async (msgId: string | number) => {
    const text = (replyDrafts[String(msgId)] || '').trim();
    if (!text) return;
    try {
      const res = await callAdminMessages(adminCode, 'reply', { id: msgId, reply: text });
      setMessages(res.items || []);
      await addAdminLog(adminCode, adminIdentity || 'Admin', 'reply_message', String(msgId));
      setReplyDrafts((prev) => ({ ...prev, [String(msgId)]: '' }));
      playSfx('send');
      onToast('উত্তর পাঠানো হয়েছে!', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Reply failed', 'error');
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = broadcastBody.trim();
    if (text.length < 2) {
      onToast('ব্রডকাস্ট মেসেজ লিখুন।', 'error');
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await callAdminBroadcast(adminCode, text, broadcastTarget);
      await addAdminLog(
        adminCode,
        adminIdentity || 'Admin',
        'broadcast_msg',
        broadcastTarget,
        `${res.count} students`,
      );
      setBroadcastBody('');
      playSfx('send');
      onToast(
        `${toBanglaDigits(res.count)} জন শিক্ষার্থীর ইনবক্সে ঘোষণা পাঠানো হয়েছে!`,
        'success',
      );
      await loadAllAdminData(adminCode, true);
    } catch (err) {
      if (isSqlPackMissingError(err)) {
        onToast('আগে Supabase SQL Editor-এ export/supabase_pack.sql রান করুন।', 'error');
      } else {
        onToast(err instanceof Error ? err.message : 'Broadcast failed', 'error');
      }
    } finally {
      setSendingBroadcast(false);
    }
  };

  // Gate View 1: Phone + Secret Code with 6-layer mauve mountain silhouette & rotating conic rim
  if (!adminCode) {
    return (
      <div className="w-full min-w-0 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 overflow-x-clip">
        <div
          className="relative min-h-[78vh] rounded-3xl overflow-hidden flex items-center justify-center p-4 sm:p-8 shadow-2xl border border-[rgba(232,205,224,0.16)]"
          style={{
            background: 'linear-gradient(180deg, #171016 0%, #3a2535 52%, #8d6c88 100%)',
          }}
        >
          {/* Ambient drifting mauve glow orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full bg-[#d5a3c6]/20 blur-3xl animate-sm-orb"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-12 -right-20 w-72 h-72 rounded-full bg-[#90507d]/25 blur-3xl animate-sm-orb"
            style={{ animationDelay: '-4.5s' }}
          />

          {/* 6-Layer Mauve Mountain Backdrop (exact reference hex palette) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 360"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-60 sm:h-72 opacity-90"
          >
            <path
              d="M0,190 L210,95 L410,175 L640,70 L890,170 L1140,85 L1440,150 L1440,360 L0,360 Z"
              fill="#7a5874"
            />
            <path
              d="M0,225 L260,130 L490,205 L730,115 L980,200 L1240,125 L1440,190 L1440,360 L0,360 Z"
              fill="#5f435a"
            />
            <path
              d="M0,260 L220,175 L460,240 L710,150 L960,235 L1200,165 L1440,225 L1440,360 L0,360 Z"
              fill="#483144"
            />
            <path
              d="M0,290 L280,210 L540,275 L820,195 L1090,270 L1320,215 L1440,255 L1440,360 L0,360 Z"
              fill="#35232f"
            />
            <path
              d="M0,320 L310,255 L580,305 L860,240 L1140,305 L1360,255 L1440,290 L1440,360 L0,360 Z"
              fill="#241821"
            />
            <path
              d="M0,342 L340,295 L640,335 L940,285 L1220,332 L1440,305 L1440,360 L0,360 Z"
              fill="#150f14"
            />
          </svg>

          {/* Animated Conic Rim + Frosted Glass Login Card */}
          <div
            key={authShakeKey}
            className={`relative w-full max-w-md rounded-2xl p-[1.5px] overflow-hidden shadow-2xl ${
              authShakeKey > 0 ? 'animate-sm-shake' : 'animate-sm-pop'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[-60%] bg-[conic-gradient(from_0deg,rgba(230,184,216,0.9),rgba(141,108,136,0.22),rgba(213,163,198,0.95),rgba(17,11,16,0.2),rgba(230,184,216,0.9))] animate-sm-spin-slow"
            />
            <div className="relative rounded-[15px] bg-[#110b10]/90 backdrop-blur-xl p-6 sm:p-8 space-y-5">
              <div
                className="flex items-center gap-3 animate-sm-stagger"
                style={{ '--stagger': 0 } as React.CSSProperties}
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#8d6c88] to-[#d5a3c6] text-[#1d0f19] flex items-center justify-center shadow-lg shadow-[#d5a3c6]/25">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#f6f0f4]">
                    Admin Panel Access
                  </h1>
                  <p className="text-xs text-[#a3959f]">
                    Supabase লাইভ কন্ট্রোল প্যানেল
                  </p>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-950/75 border border-rose-500/40 text-xs text-rose-200 font-medium animate-sm-fade">
                  {authError}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div
                  className="animate-sm-stagger"
                  style={{ '--stagger': 1 } as React.CSSProperties}
                >
                  <label className="block text-xs font-semibold text-[#dcd0d8] mb-1">
                    Admin Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#241821]/90 border border-[rgba(232,205,224,0.2)] text-sm font-mono-nums text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#d5a3c6]"
                  />
                </div>
                <div
                  className="animate-sm-stagger"
                  style={{ '--stagger': 2 } as React.CSSProperties}
                >
                  <label className="block text-xs font-semibold text-[#dcd0d8] mb-1">
                    Admin Secret Code
                  </label>
                  <div className="relative">
                    <input
                      type={showCode ? 'text' : 'password'}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="অ্যাডমিন কোড লিখুন..."
                      required
                      className="w-full pl-3.5 pr-20 py-2.5 rounded-xl bg-[#241821]/90 border border-[rgba(232,205,224,0.2)] text-sm text-[#f6f0f4] placeholder:text-[#a3959f] focus:outline-none focus:ring-2 focus:ring-[#d5a3c6]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCode((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#35232f] text-[11px] font-bold text-[#d9a7ca] hover:bg-[#483144] transition-colors"
                    >
                      {showCode ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showCode ? 'লুকান' : 'দেখুন'}</span>
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  style={{ '--stagger': 3 } as React.CSSProperties}
                  className="sm-btn-sheen w-full py-3 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#d5a3c6] text-[#1d0f19] font-extrabold text-sm transition-all active:scale-[0.98] disabled:opacity-50 animate-sm-stagger shadow-lg shadow-[#d5a3c6]/20"
                >
                  {authLoading ? 'যাচাই হচ্ছে...' : 'Admin Panel খুলুন'}
                </button>
                <p className="text-[11px] text-center text-[#a3959f] leading-relaxed">
                  অ্যাডমিন ফোন (01962538556) ও Supabase-এ সংরক্ষিত সিক্রেট কোড দিয়ে আনলক করুন। এরপর Samiul Sir / Rudro Sir সিলেক্ট করা যাবে।
                </p>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Gate View 2: Select Admin Identity with plum-mauve glow & floating Sir avatars
  if (!adminIdentity) {
    return (
      <div className="w-full min-w-0 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 overflow-x-clip">
        <div
          className="relative min-h-[72vh] rounded-3xl overflow-hidden animate-sm-bg flex items-center justify-center p-4 sm:p-8 shadow-2xl border border-[rgba(232,205,224,0.16)]"
          style={{
            background: 'linear-gradient(135deg, #150f14 0%, #3a2535 50%, #6b3f62 100%)',
          }}
        >
          <div className="w-full max-w-xl rounded-2xl bg-[#110b10]/85 backdrop-blur-xl border border-[rgba(232,205,224,0.18)] shadow-2xl p-6 sm:p-8 space-y-6 text-center animate-sm-pop">
            <div
              className="animate-sm-stagger"
              style={{ '--stagger': 0 } as React.CSSProperties}
            >
              <h2 className="text-2xl font-extrabold text-[#f6f0f4]">
                আপনি কে? পরিচয় নির্বাচন করুন
              </h2>
              <p className="text-sm text-[#dcd0d8] mt-1">
                অ্যাডমিন অ্যাকশন লগে আপনার নাম সংরক্ষিত হবে
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => selectAdminPersona('Samiul Sir')}
                style={{ '--stagger': 1 } as React.CSSProperties}
                className="p-6 rounded-2xl border border-[rgba(232,205,224,0.18)] hover:border-[#d5a3c6] bg-[#342531]/60 hover:bg-[#342531]/90 transition-all space-y-3 group animate-sm-stagger sm-card-lift active:scale-[0.98]"
              >
                <div className="w-24 h-24 rounded-full p-[3px] bg-gradient-to-tr from-[#8d6c88] to-[#d5a3c6] mx-auto animate-sm-float shadow-lg shadow-[#d5a3c6]/20">
                  <img
                    src="/assets/media/admin_samiul.jpg"
                    alt="Samiul Sir"
                    className="w-full h-full rounded-full object-cover border-2 border-[#150f14] group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="font-extrabold text-[#f6f0f4] group-hover:text-[#d9a7ca] transition-colors">
                  Samiul Sir
                </div>
              </button>
              <button
                type="button"
                onClick={() => selectAdminPersona('Rudro Sir')}
                style={{ '--stagger': 2 } as React.CSSProperties}
                className="p-6 rounded-2xl border border-[rgba(232,205,224,0.18)] hover:border-[#d5a3c6] bg-[#342531]/60 hover:bg-[#342531]/90 transition-all space-y-3 group animate-sm-stagger sm-card-lift active:scale-[0.98]"
              >
                <div
                  className="w-24 h-24 rounded-full p-[3px] bg-gradient-to-tr from-[#b9789f] to-[#e6b8d8] mx-auto animate-sm-float shadow-lg shadow-[#d5a3c6]/20"
                  style={{ animationDelay: '0.8s' }}
                >
                  <img
                    src="/assets/media/admin_rudro.jpg"
                    alt="Rudro Sir"
                    className="w-full h-full rounded-full object-cover border-2 border-[#150f14] group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="font-extrabold text-[#f6f0f4] group-hover:text-[#d9a7ca] transition-colors">
                  Rudro Sir
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const selectedStudent = selectedStudentId
    ? students.find((s) => s.id === selectedStudentId)
    : null;
  const selectedStudentDetail = selectedStudentId ? userDetails[selectedStudentId] : null;

  const chartPoints = monthlySeries.map((m, i) => ({
    x: 25 + i * 50,
    y: 86 - (m.total / maxMonthRev) * 70,
    ...m,
  }));
  const chartLinePath = chartPoints
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = chartPoints[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');
  const chartAreaPath = chartPoints.length
    ? `${chartLinePath} L ${chartPoints[chartPoints.length - 1].x} 94 L ${chartPoints[0].x} 94 Z`
    : '';

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8 overflow-x-clip">
      {/* Admin Top Header */}
      <div className="w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-wrap items-center justify-between gap-3 sm:gap-4 animate-sm-rise">
        <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
          <img
            src={
              adminIdentity === 'Rudro Sir'
                ? '/assets/media/admin_rudro.jpg'
                : '/assets/media/admin_samiul.jpg'
            }
            alt={adminIdentity}
            className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-xl object-cover border border-[#90507d]/30 dark:border-[#d5a3c6]/40"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#766671] dark:text-[#a3959f]">
              <span className="font-bold text-[#90507d] dark:text-[#d9a7ca]">{adminIdentity}</span>
              <span>·</span>
              <span>
                Supabase Live: {realtimeLive ? 'Realtime Connected' : 'RPC Active'}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] break-words animate-sm-wipe">
              Samiul Methods Control Center
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playSfx('tap');
              setAdminIdentity('');
              try {
                sessionStorage.removeItem('sm-admin-who');
              } catch {
                // ignore
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-all active:scale-[0.98]"
          >
            <Users className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca]" />
            <span>Switch Sir</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('/download/index.html');
                if (!res.ok) throw new Error('export failed');
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'index.html';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
                playSfx('win');
                onToast('index.html ডাউনলোড শুরু হয়েছে!', 'success');
              } catch {
                onToast('এক্সপোর্ট শুধু AI Studio প্রিভিউ থেকে কাজ করবে।', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-all active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca]" />
            <span>index.html</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('/download/admin.html');
                if (!res.ok) throw new Error('export failed');
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'admin.html';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1500);
                playSfx('win');
                onToast('admin.html ডাউনলোড শুরু হয়েছে!', 'success');
              } catch {
                onToast('এক্সপোর্ট শুধু AI Studio প্রিভিউ থেকে কাজ করবে।', 'error');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-all active:scale-[0.98]"
          >
            <Download className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca]" />
            <span>admin.html</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRevenueModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-all active:scale-[0.98]"
          >
            <BarChart3 className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca]" />
            <span>Revenue Report</span>
          </button>
          <button
            type="button"
            onClick={() => loadAllAdminData(adminCode)}
            disabled={loadingData}
            className="sm-btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold transition-all active:scale-[0.98]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Refresh Live</span>
          </button>
          <button
            type="button"
            onClick={handleAdminSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold hover:opacity-85 transition-all active:scale-[0.98]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {/* KPI Strip + 6-Month Revenue SVG Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 w-full min-w-0">
        <div className="lg:col-span-7 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
          <div
            style={{ '--stagger': 0 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Total Revenue</span>
            <div className="text-2xl font-extrabold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
              ৳{totalRevenue.toLocaleString()}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
              {approvedPayments.length} approved
            </span>
          </div>
          <div
            style={{ '--stagger': 1 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Pending Trx</span>
            <div className="text-2xl font-extrabold font-mono-nums text-amber-600 dark:text-amber-400 mt-1">
              {pendingCount}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f]">Needs review</span>
          </div>
          <div
            style={{ '--stagger': 2 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Enrolled Students</span>
            <div className="text-2xl font-extrabold font-mono-nums text-[#90507d] dark:text-[#d9a7ca] mt-1">
              {enrolledCount}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
              of {students.length} total
            </span>
          </div>
          <div
            style={{ '--stagger': 3 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Course Fee</span>
            <div className="text-2xl font-extrabold font-mono-nums text-[#24171f] dark:text-[#f6f0f4] mt-1">
              ৳{basePrice}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f]">{coupons.length} active coupons</span>
          </div>
          <div
            style={{ '--stagger': 4 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Unreplied Inbox</span>
            <div className="text-2xl font-extrabold font-mono-nums text-[#24171f] dark:text-[#f6f0f4] mt-1">
              {unrepliedCount}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f]">Total {messages.length} msgs</span>
          </div>
          <div
            style={{ '--stagger': 5 } as React.CSSProperties}
            className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
          >
            <span className="text-xs font-semibold text-[#766671] dark:text-[#a3959f]">Dynamic Classes</span>
            <div className="text-2xl font-extrabold font-mono-nums text-[#24171f] dark:text-[#f6f0f4] mt-1">
              {classes.length}
            </div>
            <span className="text-[11px] text-[#766671] dark:text-[#a3959f]">
              Notice: {notice.on ? 'Active' : 'Off'}
            </span>
          </div>
        </div>

        {/* 6-Month Revenue Animated SVG Bezier Curve + Bars */}
        <div
          style={{ '--stagger': 3 } as React.CSSProperties}
          className="lg:col-span-5 min-w-0 overflow-hidden p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-col justify-between animate-sm-stagger sm-card-lift"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#766671] dark:text-[#a3959f]">
              6-Month Revenue Trend
            </span>
            <span className="text-xs font-mono-nums font-bold text-[#90507d] dark:text-[#d9a7ca]">
              Peak ৳{maxMonthRev.toLocaleString()}
            </span>
          </div>

          <div className="relative">
            <svg viewBox="0 0 300 100" className="w-full h-24 overflow-visible">
              <defs>
                <linearGradient id="sm-rev-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#d5a3c6" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#90507d" stopOpacity="0" />
                </linearGradient>
              </defs>
              {chartAreaPath && (
                <path d={chartAreaPath} fill="url(#sm-rev-fill)" className="animate-sm-fade" />
              )}
              {chartLinePath && (
                <path
                  d={chartLinePath}
                  fill="none"
                  stroke="#d5a3c6"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  className="animate-sm-draw"
                />
              )}
              {chartPoints.map((pt, i) => (
                <circle
                  key={pt.key}
                  cx={pt.x}
                  cy={pt.y}
                  r="3.5"
                  style={{ '--stagger': i } as React.CSSProperties}
                  className="fill-white dark:fill-[#151016] stroke-[#90507d] dark:stroke-[#d5a3c6] stroke-2 animate-sm-stagger"
                />
              ))}
            </svg>
            <div className="grid grid-cols-6 gap-1 mt-1 text-center">
              {monthlySeries.map((m) => (
                <div key={m.key} className="space-y-0.5">
                  <div className="text-[10px] font-mono-nums font-semibold text-[#24171f] dark:text-[#f6f0f4]">
                    {m.total > 0 ? `৳${m.total}` : '0'}
                  </div>
                  <div className="text-[10px] font-semibold text-[#766671] dark:text-[#a3959f]">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Pending Action Insights Bar */}
      {(pendingCount > 0 || unrepliedCount > 0) && (
        <div className="w-full min-w-0 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="font-bold text-amber-800 dark:text-amber-200">
            দ্রুত অ্যাকশন দরকার: {pendingCount > 0 ? `${pendingCount}টি pending payment` : ''}
            {pendingCount > 0 && unrepliedCount > 0 ? ' · ' : ''}
            {unrepliedCount > 0 ? `${unrepliedCount}টি unreplied message` : ''}
          </span>
          <div className="flex flex-wrap gap-2">
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('transactions');
                  setTxFilter('pending');
                  playSfx('tap');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#1d0f19] font-extrabold transition-colors"
              >
                Review Payments
              </button>
            )}
            {unrepliedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('messages');
                  playSfx('tap');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#90507d] dark:bg-[#d5a3c6] text-white dark:text-[#1d0f19] font-extrabold hover:opacity-90 transition-opacity"
              >
                Open Inbox
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] pb-3">
        {[
          { id: 'transactions', label: `Transactions (${payments.length})` },
          { id: 'students', label: `Students & Devices (${students.length})` },
          { id: 'classes', label: `Classes (${classes.length})` },
          { id: 'coupons', label: `Coupons & Price` },
          { id: 'reviews', label: `Reviews & Notice (${reviews.length})` },
          { id: 'messages', label: `Messages & Logs (${unrepliedCount})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playSfx('tap');
              setActiveTab(t.id as AdminTab);
            }}
            className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all active:scale-[0.97] ${
              activeTab === t.id
                ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] shadow-sm shadow-[#90507d]/25'
                : 'bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#5b4553] dark:text-[#dcd0d8] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Transactions */}
      {activeTab === 'transactions' && (
        <div key="tab-transactions" className="w-full min-w-0 space-y-4 animate-sm-rise">
          {duplicateTrxSet.size > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200 break-words">
              সতর্কতা: ডুপ্লিকেট TrxID পাওয়া গেছে — {[...duplicateTrxSet].join(', ')}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTxFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                    txFilter === f
                      ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
                      : 'bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#5b4553] dark:text-[#dcd0d8] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="TrxID বা Sender খুঁজুন..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4] placeholder:text-[#766671]/70 focus:outline-none focus:border-[#90507d] dark:focus:border-[#d5a3c6]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'samiul-transactions.csv',
                    [
                      ['Date', 'Method', 'Sender', 'Amount', 'TrxID', 'Status'],
                      ...filteredPayments.map((p) => [
                        p.created_at || '',
                        p.method,
                        p.sender,
                        p.amount,
                        p.trx,
                        p.status || 'pending',
                      ]),
                    ],
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/85 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="w-full min-w-0 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] overflow-x-auto shadow-sm">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-[#766671] dark:text-[#a3959f]">
                <tr>
                  <th className="p-3.5 font-bold">Method &amp; Sender</th>
                  <th className="p-3.5 font-bold">TrxID</th>
                  <th className="p-3.5 font-bold">Amount</th>
                  <th className="p-3.5 font-bold">Status</th>
                  <th className="p-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(90,40,75,0.1)] dark:divide-[rgba(232,205,224,0.08)]">
                {filteredPayments.map((p, idx) => {
                  const isDup = duplicateTrxSet.has((p.trx || '').trim().toUpperCase());
                  const st = p.status || 'pending';
                  return (
                    <tr key={`${p.trx}-${idx}`} className="hover:bg-[#f4eef2]/70 dark:hover:bg-[#2a212b]/40 transition-colors">
                      <td className="p-3.5">
                        <div className="font-bold text-[#24171f] dark:text-[#f6f0f4]">{p.method}</div>
                        <div className="text-[#766671] dark:text-[#a3959f] font-mono-nums">{p.sender}</div>
                      </td>
                      <td className="p-3.5 font-mono-nums font-bold text-[#24171f] dark:text-[#f6f0f4]">
                        {p.trx}
                        {isDup && (
                          <span className="ml-2 text-amber-600 dark:text-amber-400 text-[10px]">
                            (Duplicate)
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono-nums font-bold text-[#24171f] dark:text-[#f6f0f4]">
                        ৳{p.amount}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`font-bold uppercase ${
                            st === 'approved'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : st === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p, 'approve')}
                            className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100"
                            title="Approve"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p, 'pending')}
                            className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 hover:bg-amber-100"
                            title="Pending"
                          >
                            <Clock className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePaymentAction(p, 'reject')}
                            className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                            title="Reject"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredPayments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[#766671] dark:text-[#a3959f]">
                      কোনো ট্রানজ্যাকশন পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Students & Devices */}
      {activeTab === 'students' && (
        <div key="tab-students" className="w-full min-w-0 space-y-4 animate-sm-rise">
          <div className="w-full min-w-0 p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#24171f] dark:text-[#f6f0f4]">
                FRPB-27 Enrollment Status: {frpbOpen ? 'OPEN' : 'CLOSED'}
              </div>
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                নতুন অ্যাক্সেস কোড এনরোলমেন্ট চালু বা বন্ধ করুন
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleFrpbOpen}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                frpbOpen
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {frpbOpen ? 'Close Enrollment' : 'Open Enrollment'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['enrolled', 'Enrolled'],
                  ['free', 'Free'],
                  ['blocked', 'Blocked'],
                  ['active7', 'Active (7d)'],
                  ['highprog', '50%+ Prog'],
                  ['hascontact', 'Has Contact'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStFilter(k)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    stFilter === k
                      ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
                      : 'bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#5b4553] dark:text-[#dcd0d8] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={stSearch}
                  onChange={(e) => setStSearch(e.target.value)}
                  placeholder="নাম, নম্বর বা ইমেইল..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4] placeholder:text-[#766671]/70 focus:outline-none focus:border-[#90507d] dark:focus:border-[#d5a3c6]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  exportCsv(
                    'samiul-students.csv',
                    [
                      ['ID', 'Name', 'Contact', 'Enrolled', 'Blocked', 'Progress', 'Last Seen'],
                      ...filteredStudents.map((s) => [
                        s.id,
                        s.name || '',
                        s.whatsapp || s.email || s.contact || '',
                        s.enrolled ? 'Yes' : 'No',
                        s.blocked ? 'Yes' : 'No',
                        s.progress || 0,
                        s.last_seen || '',
                      ]),
                    ],
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/85 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="w-full min-w-0 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] overflow-x-auto shadow-sm">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-[#766671] dark:text-[#a3959f]">
                <tr>
                  <th className="p-3.5 font-bold">Student</th>
                  <th className="p-3.5 font-bold">Contact</th>
                  <th className="p-3.5 font-bold">Status</th>
                  <th className="p-3.5 font-bold">Progress</th>
                  <th className="p-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(90,40,75,0.1)] dark:divide-[rgba(232,205,224,0.08)]">
                {filteredStudents.map((s) => {
                  const phoneDigits = normalizeBdDigits(s.whatsapp || s.contact || '');
                  const detail = userDetails[s.id];
                  return (
                    <tr key={s.id} className="hover:bg-[#f4eef2]/70 dark:hover:bg-[#2a212b]/40 transition-colors">
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(s.id)}
                          className="font-bold text-[#24171f] dark:text-[#f6f0f4] hover:text-[#90507d] dark:hover:text-[#d9a7ca] text-left transition-colors"
                        >
                          {s.name || detail?.name || 'Unnamed Student'}
                        </button>
                        <div className="text-[11px] text-[#766671] dark:text-[#a3959f] font-mono-nums">
                          {detail?.sessions?.length || 0} devices
                        </div>
                      </td>
                      <td className="p-3.5 font-mono-nums text-[#5b4553] dark:text-[#dcd0d8]">
                        {s.whatsapp || s.email || s.contact || '—'}
                      </td>
                      <td className="p-3.5 font-bold">
                        {s.blocked ? (
                          <span className="text-rose-600 dark:text-rose-400">Blocked</span>
                        ) : s.enrolled ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Enrolled{s.manualEnrolled ? ' (Manual)' : ''}
                          </span>
                        ) : (
                          <span className="text-[#766671] dark:text-[#a3959f]">Free</span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono-nums font-bold text-[#24171f] dark:text-[#f6f0f4]">
                        {s.progress ?? 0}%
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/^01[3-9]\d{8}$/.test(phoneDigits) && (
                            <a
                              href={`https://wa.me/88${phoneDigits}?text=${encodeURIComponent(
                                'আসসালামু আলাইকুম! Samiul Methods থেকে বলছি।',
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1"
                            >
                              <span>WA</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedStudentId(s.id)}
                            className="p-1.5 rounded-lg bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4]"
                            title="Devices & Details"
                          >
                            <Smartphone className="w-4 h-4" />
                          </button>
                          {(!s.enrolled || s.manualEnrolled) && (
                            <button
                              type="button"
                              onClick={() => handleToggleManualEnroll(s)}
                              disabled={manualEnrollBusyId === s.id}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-60 ${
                                s.manualEnrolled
                                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              }`}
                              title={
                                s.manualEnrolled
                                  ? 'Revoke Manual Enrollment'
                                  : 'Enroll Manually (TrxID ছাড়া)'
                              }
                            >
                              {s.manualEnrolled ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Revoke</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Enroll</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleStudentBlock(s)}
                            className={`p-1.5 rounded-lg ${
                              s.blocked
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600'
                            }`}
                            title={s.blocked ? 'Unblock' : 'Block'}
                          >
                            {s.blocked ? <Unlock className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Classes */}
      {activeTab === 'classes' && (
        <div key="tab-classes" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 w-full min-w-0 animate-sm-rise">
          <form
            ref={classFormRef}
            onSubmit={handleAddClass}
            className={`lg:col-span-5 w-full min-w-0 max-w-full p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border space-y-3.5 h-fit overflow-hidden scroll-mt-20 transition-colors ${
              editingClassId !== null
                ? 'border-[#90507d] dark:border-[#d5a3c6] ring-1 ring-[#90507d]/25 dark:ring-[#d5a3c6]/25'
                : 'border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm sm:text-base text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2 min-w-0">
                {editingClassId !== null ? (
                  <>
                    <Pencil className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
                    <span className="min-w-0 break-words">ক্লাস এডিট করুন</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
                    <span className="min-w-0 break-words">নতুন লাইভ ক্লাস যোগ করুন</span>
                  </>
                )}
              </h3>
              {editingClassId !== null && (
                <button
                  type="button"
                  onClick={handleCancelEditClass}
                  className="text-[11px] font-bold text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4] px-2 py-1 rounded-lg bg-[#f4eef2] dark:bg-[#2a212b] whitespace-nowrap shrink-0"
                >
                  বাতিল
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 w-full min-w-0">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">Subject</label>
                <select
                  value={clsSub}
                  onChange={(e) => setClsSub(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
                >
                  {clsSub && !SUBJECT_KEYS.includes(clsSub) && (
                    <option value={clsSub}>{clsSub}</option>
                  )}
                  {SUBJECT_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">Chapter No</label>
                <input
                  type="number"
                  value={clsChap}
                  onChange={(e) => setClsChap(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4] font-mono-nums"
                />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                <label className="text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8]">Chapter Title (Bangla / Banglish)</label>
                <button
                  type="button"
                  onClick={handleTransliterate}
                  disabled={translitLoading}
                  className="text-[11px] font-bold text-[#90507d] dark:text-[#d9a7ca] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{translitLoading ? '...' : 'Banglish → বাংলা'}</span>
                </button>
              </div>
              <input
                type="text"
                value={clsTitle}
                onChange={(e) => setClsTitle(e.target.value)}
                placeholder="যেমন: গতির সমীকরণ"
                required
                className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full min-w-0">
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">Part Label</label>
                <input
                  type="text"
                  value={clsLabel}
                  onChange={(e) => setClsLabel(e.target.value)}
                  placeholder="Part 1 / CQ"
                  className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">Thumbnail (640x360)</label>
                <div className="flex gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => thumbFileRef.current?.click()}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-dashed border-[rgba(90,40,75,0.28)] dark:border-[rgba(232,205,224,0.24)] text-[#5b4553] dark:text-[#dcd0d8] text-xs font-semibold flex items-center justify-center gap-1 hover:border-[#90507d] dark:hover:border-[#d5a3c6] transition-colors whitespace-nowrap"
                  >
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{clsThumb ? 'Change' : 'Upload'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateThumb}
                    className="shrink-0 px-2.5 py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] text-[#90507d] dark:text-[#d9a7ca] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#e3cfe0] dark:hover:bg-[#3a2d3b] transition-colors whitespace-nowrap"
                    title="Auto Generate Thumbnail"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Generate</span>
                  </button>
                </div>
                <input
                  ref={thumbFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleThumbUpload}
                  className="hidden"
                />
              </div>
            </div>
            {clsThumb && (
              <div className="relative rounded-xl overflow-hidden border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] aspect-video animate-sm-pop">
                <img
                  src={clsThumb}
                  alt="Generated class thumbnail preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setClsThumb('')}
                  className="absolute top-2 right-2 p-1 rounded-lg bg-[#151016]/85 text-white hover:bg-[#151016]"
                  aria-label="Clear thumbnail"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] mb-1">Video URL (Facebook / Drive)</label>
              <input
                type="url"
                value={clsUrl}
                onChange={(e) => setClsUrl(e.target.value)}
                placeholder="https://..."
                required
                className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingClass}
                className="flex-1 min-w-0 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] hover:opacity-95 disabled:opacity-60 font-bold text-xs shadow-md shadow-[#90507d]/20 text-center"
              >
                {savingClass
                  ? 'সেভ হচ্ছে...'
                  : editingClassId !== null
                    ? 'আপডেট সেভ করুন'
                    : 'ক্লাস যোগ করুন'}
              </button>
              {editingClassId !== null && (
                <button
                  type="button"
                  onClick={handleCancelEditClass}
                  disabled={savingClass}
                  className="px-4 py-2.5 rounded-xl border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-[#5b4553] dark:text-[#dcd0d8] hover:bg-[#f4eef2] dark:hover:bg-[#2a212b] text-xs font-bold whitespace-nowrap shrink-0"
                >
                  বাতিল
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 w-full min-w-0 max-w-full space-y-2.5">
            {/* Classes Search & Subject Filter Chips */}
            {classes.length > 0 && (() => {
              const subCounts: Record<string, number> = {};
              for (const item of classes) {
                subCounts[item.subject] = (subCounts[item.subject] || 0) + 1;
              }
              const subList = Object.keys(subCounts).sort();
              const q = clsSearch.trim().toLowerCase();
              const filteredCls = classes.filter((item) => {
                if (clsSubFilter !== 'all' && item.subject !== clsSubFilter) return false;
                if (!q) return true;
                return (
                  (item.title || '').toLowerCase().includes(q) ||
                  (item.label || '').toLowerCase().includes(q) ||
                  (item.subject || '').toLowerCase().includes(q) ||
                  (item.url || '').toLowerCase().includes(q)
                );
              });
              return (
                <>
                  <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[160px]">
                        <Search className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3 top-2.5" />
                        <input
                          type="search"
                          value={clsSearch}
                          onChange={(e) => setClsSearch(e.target.value)}
                          placeholder="ক্লাস টাইটেল, বিষয় বা লিংক খুঁজুন..."
                          className="w-full min-w-0 pl-9 pr-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#766671] dark:text-[#a3959f] whitespace-nowrap shrink-0">
                        {filteredCls.length}/{classes.length} ক্লাস
                      </span>
                    </div>
                    {subList.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setClsSubFilter('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                            clsSubFilter === 'all'
                              ? 'bg-[#90507d] dark:bg-[#d5a3c6] text-white dark:text-[#1d0f19]'
                              : 'bg-[#f4eef2] dark:bg-[#2a212b] text-[#5b4553] dark:text-[#dcd0d8]'
                          }`}
                        >
                          All ({classes.length})
                        </button>
                        {subList.map((sName) => (
                          <button
                            key={sName}
                            type="button"
                            onClick={() => setClsSubFilter(sName)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                              clsSubFilter === sName
                                ? 'bg-[#90507d] dark:bg-[#d5a3c6] text-white dark:text-[#1d0f19]'
                                : 'bg-[#f4eef2] dark:bg-[#2a212b] text-[#5b4553] dark:text-[#dcd0d8]'
                            }`}
                          >
                            {sName} ({subCounts[sName]})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {filteredCls.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-xs text-[#766671] dark:text-[#a3959f] text-center">
                      এই সার্চ/ফিল্টারে কোনো ক্লাস পাওয়া যায়নি।
                    </div>
                  ) : (
                    filteredCls.map((c) => {
                      const isEditing = editingClassId === c.id;
                      return (
                        <div
                          key={String(c.id)}
                          className={`w-full min-w-0 max-w-full overflow-hidden p-3.5 sm:p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border flex items-center justify-between gap-3 transition-colors ${
                            isEditing
                              ? 'border-[#90507d] dark:border-[#d5a3c6] ring-1 ring-[#90507d]/25 dark:ring-[#d5a3c6]/25'
                              : 'border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)]'
                          }`}
                        >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {c.thumb && (
                        <img
                          src={c.thumb}
                          alt={c.title}
                          referrerPolicy="no-referrer"
                          className="w-16 h-10 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] break-words">
                          {c.subject} · Ch {c.chapter} {c.label ? `· ${c.label}` : ''}
                        </div>
                        <div className="font-bold text-sm text-[#24171f] dark:text-[#f6f0f4] break-words">
                          {c.title}
                        </div>
                        <div className="text-[11px] text-[#766671] dark:text-[#a3959f] truncate max-w-full">
                          {c.url}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditClass(c)}
                        className="p-2 rounded-lg bg-[#ecdfe8] dark:bg-[#2a212b] text-[#90507d] dark:text-[#d9a7ca] hover:bg-[#e3cfe0] dark:hover:bg-[#3a2d3b] transition-colors"
                        title="Edit Class"
                        aria-label="Edit class"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(c)}
                        className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 transition-colors"
                        title="Delete Class"
                        aria-label="Delete class"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                        );
                      })
                  )}
                </>
              );
            })()}
            {classes.length === 0 && (
              <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-xs text-[#766671] dark:text-[#a3959f] text-center">
                ডাইনামিকভাবে যোগ করা কোনো ক্লাস নেই।
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Coupons & Base Price */}
      {activeTab === 'coupons' && (
        <div key="tab-coupons" className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 w-full min-w-0 animate-sm-rise">
          <form
            onSubmit={handleSaveBasePrice}
            className="w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4 h-fit"
          >
            <h3 className="font-extrabold text-base text-[#24171f] dark:text-[#f6f0f4]">
              মূল কোর্স ফি পরিবর্তন (৳)
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                value={priceDraft}
                onChange={(e) => setPriceDraft(e.target.value)}
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-sm text-[#24171f] dark:text-[#f6f0f4] font-mono-nums"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] hover:opacity-95 text-xs font-bold whitespace-nowrap shrink-0"
              >
                Update Price
              </button>
            </div>
          </form>

          <div className="w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
            <h3 className="font-extrabold text-base text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2">
              <Tag className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
              <span>ডিসকাউন্ট কুপন ম্যানেজার</span>
            </h3>

            <form onSubmit={handleAddCoupon} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={cpnCode}
                onChange={(e) => setCpnCode(e.target.value)}
                placeholder="CODE50"
                required
                className="min-w-0 w-full px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4] uppercase font-mono-nums"
              />
              <input
                type="number"
                value={cpnPrice}
                onChange={(e) => setCpnPrice(e.target.value)}
                placeholder="Price (৳)"
                required
                className="min-w-0 w-full px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4] font-mono-nums"
              />
              <button
                type="submit"
                className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] hover:opacity-95 text-xs font-bold whitespace-nowrap"
              >
                Add Coupon
              </button>
            </form>

            <div className="space-y-2">
              {coupons.map((c) => (
                <div
                  key={c.code}
                  className="p-3 rounded-xl bg-[#f4eef2]/80 dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 break-words">
                    <span className="font-mono-nums font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                      {c.code}
                    </span>
                    <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-bold">
                      → ৳{c.price}
                    </span>
                    {c.expires && <span className="ml-2 text-[#766671] dark:text-[#a3959f]">Exp: {c.expires}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCoupon(c.code)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Reviews & Top Site Notice */}
      {activeTab === 'reviews' && (
        <div key="tab-reviews" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 w-full min-w-0 animate-sm-rise">
          <form
            onSubmit={handleSaveNotice}
            className="lg:col-span-5 w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4 h-fit"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-base text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2">
                <Megaphone className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
                <span>Top Site Notice</span>
              </h3>
              <label className="flex items-center gap-2 text-xs font-bold text-[#5b4553] dark:text-[#dcd0d8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={noticeOnDraft}
                  onChange={(e) => setNoticeOnDraft(e.target.checked)}
                  className="rounded text-[#90507d]"
                />
                <span>{noticeOnDraft ? 'Active' : 'Hidden'}</span>
              </label>
            </div>
            <textarea
              rows={3}
              value={noticeBodyDraft}
              onChange={(e) => setNoticeBodyDraft(e.target.value)}
              placeholder="ওয়েবসাইটের শীর্ষে দেখানোর জন্য ঘোষণা..."
              className="w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] hover:opacity-95 font-bold text-xs shadow-md shadow-[#90507d]/20"
            >
              নোটিশ সেভ করুন
            </button>
          </form>

          <div className="lg:col-span-7 w-full min-w-0 space-y-2.5">
            {reviews.map((rv) => (
              <div
                key={rv.user_id}
                className="w-full min-w-0 overflow-hidden p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex items-start justify-between gap-3"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] break-words">
                      {rv.name}
                    </span>
                    <span
                      className={`font-bold ${
                        rv.approved ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rv.approved ? 'Approved' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5b4553] dark:text-[#dcd0d8] break-words">{rv.body}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReviewAction(rv, rv.approved ? 'rv_off' : 'rv_on')}
                    className="px-2.5 py-1.5 rounded-lg bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold"
                  >
                    {rv.approved ? 'Hide' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewAction(rv, 'rv_del')}
                    className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: Messages, Action Logs & Live Health */}
      {activeTab === 'messages' && (
        <div key="tab-messages" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 w-full min-w-0 animate-sm-rise">
          <div className="lg:col-span-7 w-full min-w-0 space-y-4">
            {/* 1-Click Broadcast Announcement */}
            <form
              onSubmit={handleSendBroadcast}
              className="w-full min-w-0 overflow-hidden p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sm sm:text-base text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2 min-w-0">
                  <Megaphone className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
                  <span>1-Click Broadcast Message</span>
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { key: 'all', label: 'All' },
                    { key: 'enrolled', label: 'Enrolled' },
                    { key: 'free', label: 'Free' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setBroadcastTarget(opt.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        broadcastTarget === opt.key
                          ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
                          : 'bg-[#ecdfe8] dark:bg-[#2a212b] text-[#5b4553] dark:text-[#dcd0d8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder="সবাইকে বা নির্দিষ্ট গ্রুপের ইনবক্সে এক ক্লিকে ঘোষণা পাঠান..."
                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs sm:text-sm text-[#24171f] dark:text-[#f6f0f4]"
              />
              <button
                type="submit"
                disabled={sendingBroadcast || !broadcastBody.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] hover:opacity-95 disabled:opacity-60 font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-md shadow-[#90507d]/20"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {sendingBroadcast
                    ? 'পাঠানো হচ্ছে...'
                    : `Broadcast পাঠান (${
                        broadcastTarget === 'all'
                          ? 'All Students'
                          : broadcastTarget === 'enrolled'
                            ? 'Enrolled Only'
                            : 'Free Only'
                      })`}
                </span>
              </button>
            </form>

            <h3 className="font-extrabold text-base text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2 pt-1">
              <MessageSquare className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
              <span>Student Inbox ({messages.length})</span>
            </h3>

            {messages.map((m) => (
              <div
                key={String(m.id)}
                className="w-full min-w-0 overflow-hidden p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#766671] dark:text-[#a3959f]">
                  <span className="font-mono-nums">User: {m.user_id.slice(0, 8)}...</span>
                  <span>{m.at ? new Date(m.at).toLocaleString() : ''}</span>
                </div>
                <p className="text-sm font-medium text-[#24171f] dark:text-[#f6f0f4] break-words">{m.body}</p>
                {m.reply ? (
                  <div className="p-2.5 rounded-xl bg-[#ecdfe8]/80 dark:bg-[#2a212b]/80 text-xs text-[#24171f] dark:text-[#d9a7ca] font-semibold break-words">
                    Reply: {m.reply}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={replyDrafts[String(m.id)] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [String(m.id)]: e.target.value,
                        }))
                      }
                      placeholder="উত্তর লিখুন..."
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#24171f] dark:text-[#f6f0f4]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReplyMessage(m.id)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 w-full min-w-0 space-y-5">
            {/* Live Supabase Status Card */}
            <div className="w-full min-w-0 overflow-hidden p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-2.5">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#24171f] dark:text-[#f6f0f4]">
                <Database className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>Supabase Project Health</span>
              </div>
              <div className="text-xs text-[#5b4553] dark:text-[#dcd0d8] space-y-1 font-mono-nums break-all">
                <div>Endpoint: {SUPABASE_URL.replace('https://', '')}</div>
                <div>Realtime Channels: {realtimeLive ? 'SUBSCRIBED' : 'CONNECTING'}</div>
                <div className="break-words">Live Store Table: progress, payments, reviews, messages</div>
              </div>
            </div>

            {/* Action Log */}
            <div className="w-full min-w-0 overflow-hidden p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-3">
              <div className="flex items-center gap-2 font-extrabold text-sm text-[#24171f] dark:text-[#f6f0f4]">
                <History className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
                <span>Recent Admin Action Log</span>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {logs.slice(0, 25).map((lg, idx) => (
                  <div
                    key={`${lg.at}-${idx}`}
                    className="p-2.5 rounded-xl bg-[#f4eef2]/80 dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-xs min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-bold text-[#24171f] dark:text-[#f6f0f4] break-words">
                        {lg.admin} · {lg.action}
                      </span>
                      <span className="text-[10px] text-[#766671] dark:text-[#a3959f] shrink-0">
                        {lg.at ? new Date(lg.at).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#766671] dark:text-[#a3959f] break-words">
                      Target: {lg.target} {lg.note ? `(${lg.note})` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Student Detail & Devices Modal */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-[78] bg-[#150f14]/75 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
          role="dialog"
          aria-modal="true"
          aria-label="Student Details"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.18)] shadow-2xl p-5 sm:p-6 space-y-4 animate-sm-pop">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] break-words">
                  {selectedStudent.name || selectedStudentDetail?.name || 'Student Detail'}
                </h3>
                <p className="text-xs text-[#766671] dark:text-[#a3959f] font-mono-nums break-all">{selectedStudent.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="p-1.5 rounded-lg shrink-0 text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#24171f] dark:text-[#f6f0f4]">
              <div>
                <span className="font-bold">Contact:</span>{' '}
                {selectedStudent.whatsapp || selectedStudent.email || selectedStudent.contact || '—'}
              </div>
              <div>
                <span className="font-bold">Progress:</span>{' '}
                {toBanglaDigits(selectedStudent.progress ?? 0)}%
              </div>
              <div>
                <span className="font-bold">Active Devices:</span>
              </div>
              <div className="space-y-1.5">
                {(selectedStudentDetail?.sessions || []).length === 0 ? (
                  <p className="text-[#766671] dark:text-[#a3959f]">কোনো ডিভাইস সেশন নেই।</p>
                ) : (
                  selectedStudentDetail?.sessions.map((sess, idx) => (
                    <div
                      key={`${sess.last}-${idx}`}
                      className="p-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between"
                    >
                      <span className="font-semibold">{parseDeviceUA(sess.ua)}</span>
                      <span className="text-[#766671] dark:text-[#a3959f] font-mono-nums">
                        {sess.last ? new Date(sess.last).toLocaleDateString() : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
              <button
                type="button"
                onClick={() => handleForceLogoutStudent(selectedStudent.id)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Force Logout All Devices
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revenue Report Modal */}
      {showRevenueModal && (
        <div
          className="fixed inset-0 z-[78] bg-[#150f14]/75 backdrop-blur-sm flex items-center justify-center p-4 animate-sm-fade"
          role="dialog"
          aria-modal="true"
          aria-label="Revenue Report"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.18)] shadow-2xl p-5 sm:p-6 space-y-4 animate-sm-pop">
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)]">
              <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                Monthly Revenue Breakdown
              </h3>
              <button
                type="button"
                onClick={() => setShowRevenueModal(false)}
                className="p-1.5 rounded-lg text-[#766671] dark:text-[#a3959f] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {monthlySeries.map((m, idx) => (
                <div
                  key={m.key}
                  style={{ '--stagger': idx } as React.CSSProperties}
                  className="p-3 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between text-xs animate-sm-stagger sm-card-lift"
                >
                  <span className="font-bold text-[#24171f] dark:text-[#f6f0f4]">
                    {m.label} ({m.key})
                  </span>
                  <span className="font-mono-nums font-extrabold text-emerald-600 dark:text-emerald-400">
                    ৳{m.total.toLocaleString()} ({m.count} tx)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
