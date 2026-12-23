import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Search,
  Play,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Lock,
  Unlock,
  GraduationCap,
  Send,
  Star,
  MessageSquare,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  RefreshCw,
  Cloud,
  ExternalLink,
  FileText,
  KeyRound,
  ArrowRight,
  Sparkles,
  Megaphone,
  Smartphone,
  Monitor,
  Download,
  Crown,
  ArrowLeft,
  Bookmark,
  Trophy,
} from 'lucide-react';
import type { PortalPanel } from './Navbar';
import {
  type SubjectData,
  type MockQuestion,
  ROUTINE,
  PRACTICE_SHEETS,
  TEACHERS,
  FAQ_ITEMS,
  formatRoutineDateBn,
  toBanglaDigits,
  searchChapters,
  generateRandomMockQuiz,
  parseChapterExam,
  chapterHeading,
} from '../data/courses';
import {
  type AppUser,
  type UserLiveData,
  type FrpbStatus,
  type StudentPayment,
  type StudentReview,
  type StudentMessage,
  type LeaderboardEntry,
  sendMessage,
  submitReview,
  fetchLeaderboard,
} from '../lib/supabase';
import { playSfx } from '../lib/sound';
import {
  handleAppPackageDownload,
  type PolicyKey,
  type ToastTone,
} from './UiPrimitives';

interface StudentPortalProps {
  user: AppUser | null;
  subjects: Record<string, SubjectData>;
  liveData: UserLiveData;
  frpbStatus: FrpbStatus;
  basePrice: number | null;
  payments: StudentPayment[];
  reviews: StudentReview[];
  reviewsRequireAuth: boolean;
  messages: StudentMessage[];
  syncState: 'synced' | 'syncing' | 'error';
  darkMode: boolean;
  sfxOn: boolean;
  onToggleTheme: () => void;
  onToggleSfx: () => void;
  onSyncNow: () => void;
  onUpdateLiveData: (updater: (prev: UserLiveData) => UserLiveData) => void;
  onOpenAuth: (msg?: string) => void;
  onOpenCourse: (subjectKey: string, chapterIdx: number | null, videoIdx?: number) => void;
  onOpenRoutine: () => void;
  onOpenExam: (title: string, questions: MockQuestion[]) => void;
  onOpenFrpbEnroll: () => void;
  onOpenPayment: (method: 'bKash' | 'Nagad') => void;
  onOpenDashboard: () => void;
  onOpenPolicy: (policy: PolicyKey) => void;
  onRefreshReviews: () => void;
  onRefreshMessages: () => void;
  onOpenAdmin: () => void;
  onOpenDemoNotFound: () => void;
  onOpenNotice: () => void;
  onOpenDownload: () => void;
  onToast: (msg: string, tone?: ToastTone) => void;
  activePanel: PortalPanel;
  onSelectPanel: (panel: PortalPanel) => void;
}

const FRPB_PLUM_THUMBNAIL = '/src/assets/images/frpb_plum_theme_1798018818294.jpg';
const SSC_EXAM_DATE = new Date('2027-03-14T10:00:00+06:00').getTime();

function getDhakaTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function StudentPortal({
  user,
  subjects,
  liveData,
  frpbStatus,
  basePrice,
  payments,
  reviews,
  reviewsRequireAuth,
  messages,
  syncState,
  darkMode,
  sfxOn,
  onToggleTheme,
  onToggleSfx,
  onSyncNow,
  onUpdateLiveData,
  onOpenAuth,
  onOpenCourse,
  onOpenRoutine,
  onOpenExam,
  onOpenFrpbEnroll,
  onOpenPayment,
  onOpenDashboard,
  onOpenPolicy,
  onRefreshReviews,
  onRefreshMessages,
  onOpenAdmin,
  onOpenDemoNotFound,
  onOpenNotice,
  onOpenDownload,
  onToast,
  activePanel,
  onSelectPanel,
}: StudentPortalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [coursesExpanded, setCoursesExpanded] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [quickDockOpen, setQuickDockOpen] = useState(false);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [sendingReview, setSendingReview] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardNeedsSql, setLeaderboardNeedsSql] = useState(false);
  const holdTimerRef = useRef<number | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    const res = await fetchLeaderboard();
    setLeaderboard(res.entries);
    setLeaderboardNeedsSql(Boolean(res.needsSql));
    setLeaderboardLoading(false);
  }, []);

  useEffect(() => {
    if (activePanel === 'practice') {
      void loadLeaderboard();
    }
  }, [activePanel, loadLeaderboard]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  const startBuildHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      playSfx('login');
      onOpenAdmin();
    }, 3000);
  };

  const cancelBuildHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const todayIso = useMemo(() => getDhakaTodayIso(), []);
  const subjectList = useMemo(() => Object.values(subjects), [subjects]);

  // Live SSC 2027 & Routine Countdown
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setNowMs(now);
      const diff = Math.max(0, SSC_EXAM_DATE - now);
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdown({ days, hours, mins, secs });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const searchHits = useMemo(
    () => (searchQuery.trim() ? searchChapters(searchQuery, subjects) : []),
    [searchQuery, subjects],
  );

  // Course Progress Stats
  const totalChapters = useMemo(
    () => subjectList.reduce((acc, s) => acc + s.ch.length, 0),
    [subjectList],
  );
  const completedChapters = useMemo(() => {
    const vp = liveData['sm-vp2'] || {};
    return Object.values(vp).filter((v) => v === 1).length;
  }, [liveData]);

  // 7-day study streak calendar
  const last7Days = useMemo(() => {
    const arr: string[] = [];
    const base = new Date(`${todayIso}T12:00:00Z`);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base.getTime() - i * 86400000);
      arr.push(d.toISOString().slice(0, 10));
    }
    return arr;
  }, [todayIso]);

  const studyMap = liveData['sm-study'] || {};
  const streakCount = useMemo(() => {
    let count = 0;
    for (let i = last7Days.length - 1; i >= 0; i--) {
      if (studyMap[last7Days[i]]) count++;
      else if (i < last7Days.length - 1) break;
    }
    return count;
  }, [last7Days, studyMap]);

  const todayRoutine = useMemo(
    () => ROUTINE.rows.find((r) => r[0] === todayIso) || null,
    [todayIso],
  );

  const routineClasses = useMemo(
    () => ROUTINE.rows.filter((r) => Boolean(r[3])),
    [],
  );

  const completedRoutineCount = useMemo(
    () => routineClasses.filter((r) => Boolean(studyMap[`${r[0]}${r[1]}`])).length,
    [routineClasses, studyMap],
  );

  const routinePct = routineClasses.length
    ? Math.round((completedRoutineCount / routineClasses.length) * 100)
    : 0;

  const nextClassLabel = useMemo(() => {
    const nextRow = ROUTINE.rows.find((r) => {
      if (!r[3]) return false;
      const atMs = Date.parse(`${r[0]}T${ROUTINE.at}:00+06:00`);
      return Number.isFinite(atMs) && atMs > nowMs;
    });
    if (!nextRow) return 'নতুন রুটিনের অপেক্ষায়';
    const atMs = Date.parse(`${nextRow[0]}T${ROUTINE.at}:00+06:00`);
    const q = Math.max(0, Math.floor((atMs - nowMs) / 1000));
    const d = Math.floor(q / 86400);
    const hms = [Math.floor(q / 3600) % 24, Math.floor(q / 60) % 60, q % 60]
      .map((v) => toBanglaDigits(String(v).padStart(2, '0')))
      .join(':');
    return `পরের ক্লাস: ${nextRow[1]} · বাকি ${d ? `${toBanglaDigits(d)} দিন ` : ''}${hms}`;
  }, [nowMs]);

  const lastWatched = liveData['sm-last2'];
  const lastSubject = lastWatched ? subjects[lastWatched.s] : null;
  const lastChapter =
    lastSubject && typeof lastWatched?.c === 'number'
      ? lastSubject.ch[lastWatched.c]
      : null;

  const canAccessCourse = Boolean(user && frpbStatus.enrolled && !frpbStatus.blocked);

  const requireEnrollmentAction = (authReason: string) => {
    if (frpbStatus.blocked) {
      onToast('তোমার অ্যাকাউন্টটি ব্লক করা হয়েছে।', 'error');
      return;
    }
    if (!user) {
      onOpenAuth(authReason);
      return;
    }
    playSfx('lock');
    if (frpbStatus.open) {
      onOpenFrpbEnroll();
    } else {
      onToast('FRPB-27 ব্যাচে এনরোল ছাড়া এটি ব্যবহার করা যাবে না।', 'info');
      onOpenPayment('bKash');
    }
  };

  const handleSubjectClick = (subKey: string, chIdx: number | null = null, vIdx = 0) => {
    if (!canAccessCourse) {
      requireEnrollmentAction('কোর্সের ক্লাস দেখতে আগে লগইন ও এনরোল করো।');
      return;
    }
    onOpenCourse(subKey, chIdx, vIdx);
  };

  const handleToggleTodayStudy = () => {
    if (!canAccessCourse) {
      requireEnrollmentAction('স্টাডি স্ট্রিক ব্যবহার করতে আগে লগইন ও এনরোল করো।');
      return;
    }
    playSfx(studyMap[todayIso] ? 'tap' : 'win');
    onUpdateLiveData((prev) => {
      const next = { ...(prev['sm-study'] || {}) };
      if (next[todayIso]) delete next[todayIso];
      else next[todayIso] = 'done';
      return { ...prev, 'sm-study': next };
    });
  };

  const handleToggleRoutineClass = (dateIso: string, subjectName: string) => {
    if (!canAccessCourse) {
      requireEnrollmentAction('ক্লাস প্রগ্রেস সেভ করতে আগে লগইন ও এনরোল করো।');
      return;
    }
    if (dateIso > todayIso) return;
    const key = `${dateIso}${subjectName}`;
    const markingDone = !studyMap[key];
    playSfx(markingDone ? 'win' : 'tap');
    onUpdateLiveData((prev) => {
      const next = { ...(prev['sm-study'] || {}) };
      if (next[key]) delete next[key];
      else {
        next[key] = todayIso;
        next[todayIso] = 'done';
      }
      return { ...prev, 'sm-study': next };
    });
  };

  const handleTogglePracticeSheet = (index: number) => {
    if (!canAccessCourse) {
      requireEnrollmentAction('প্র্যাকটিস শিট দেখতে আগে লগইন ও এনরোল করো।');
      return;
    }
    const curr = liveData['sm-ps'] || [];
    const exists = curr.includes(index);
    playSfx(exists ? 'tap' : 'win');
    onUpdateLiveData((prev) => {
      const list = prev['sm-ps'] || [];
      return {
        ...prev,
        'sm-ps': exists ? list.filter((x) => x !== index) : [...list, index],
      };
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('স্যারকে সরাসরি মেসেজ পাঠাতে আগে লগইন করো।');
      return;
    }
    if (!msgText.trim()) return;
    setSendingMsg(true);
    const res = await sendMessage(msgText.trim());
    setSendingMsg(false);
    if (!res.ok) {
      onToast(res.error || 'মেসেজ পাঠানো যায়নি।', 'error');
      return;
    }
    playSfx('send');
    setMsgText('');
    onToast('মেসেজ পাঠানো হয়েছে! উত্তর এলে এখানেই দেখাবে।', 'success');
    onRefreshMessages();
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth('রিভিউ দিতে আগে লগইন করো।');
      return;
    }
    if (!reviewText.trim()) return;
    setSendingReview(true);
    const res = await submitReview({
      user_id: user.id,
      name: liveData['sm-prof']?.nm || user.name || 'Student',
      body: reviewText.trim(),
    });
    setSendingReview(false);
    if (!res.ok) {
      onToast(
        res.duplicate ? 'তুমি আগেই রিভিউ দিয়েছ।' : res.error || 'রিভিউ জমা হয়নি।',
        'error',
      );
      return;
    }
    playSfx('win');
    setReviewText('');
    onToast('তোমার রিভিউ পাঠানো হয়েছে! অ্যাডমিন অনুমোদনের পর দেখা যাবে।', 'success');
    onRefreshReviews();
  };

  return (
    <div className="space-y-12 sm:space-y-16 pb-16 w-full overflow-x-clip">
      {/* Compact Workspace Toolbar */}
      <div className="w-full border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] bg-white/75 dark:bg-[#151016]/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#5b4553] dark:text-[#dcd0d8] min-w-0">
            <span className="font-bold text-[#24171f] dark:text-[#f6f0f4] whitespace-nowrap">SSC 2027 · FRPB-27</span>
            <span className="hidden min-[380px]:inline">·</span>
            <span className="tabular-nums text-[11px] sm:text-xs">
              {user
                ? `লাইভ স্টোর: ${
                    syncState === 'syncing'
                      ? 'সিঙ্ক হচ্ছে...'
                      : syncState === 'error'
                        ? 'অফলাইন ক্যাশ'
                        : 'সংযুক্ত ✓'
                  }`
                : 'লগইন করলে প্রগ্রেস লাইভ সংরক্ষিত হবে'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenDownload}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#f6c453]/60 bg-[#24171f] dark:bg-[#2a212b] text-[#f6c453] hover:opacity-95 font-bold text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-all"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>Download App</span>
            </button>
            <button
              type="button"
              onClick={onOpenNotice}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#90507d] dark:text-[#d9a7ca] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-colors"
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>Notice</span>
            </button>
            {user && (
              <button
                type="button"
                onClick={onSyncNow}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSfx}
              className="p-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] shrink-0 transition-colors"
              aria-label={sfxOn ? 'Mute sound effects' : 'Enable sound effects'}
              title={sfxOn ? 'Sound On' : 'Sound Off'}
            >
              {sfxOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" /> : <Moon className="w-3.5 h-3.5 text-[#90507d] shrink-0" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Panel Header (shown when a hidden menu segment panel is open) */}
      {activePanel !== 'home' && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2">
          <div className="p-4 sm:p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 animate-sm-rise">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => onSelectPanel('home')}
                className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#e1cede] dark:hover:bg-[#382b39] text-xs font-extrabold whitespace-nowrap transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>হোমে ফিরে যাও</span>
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#90507d] dark:text-[#d9a7ca]">
                  DEDICATED PORTAL PANEL
                </p>
                <h1 className="text-base sm:text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] leading-snug">
                  {activePanel === 'courses' && 'Courses — FRPB-27 ও ১৪টি বিষয়'}
                  {activePanel === 'routine' && 'Routine — ক্লাস রুটিন ও লাইভ কাউন্টডাউন'}
                  {activePanel === 'practice' && 'Practice & Exam — স্টাডি ট্র্যাকার ও মক এক্সাম'}
                  {activePanel === 'store' && 'Book Store — বই বান্ডেল ও ফ্রি স্টাডি নোট'}
                  {activePanel === 'messages' && 'Message Sir — স্যারকে সরাসরি মেসেজ'}
                </h1>
              </div>
            </div>

            {user && payments.length > 0 && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="self-start sm:self-auto text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] hover:underline shrink-0"
              >
                My Payments ({toBanglaDigits(payments.length)})
              </button>
            )}
          </div>
        </div>
      )}

      {/* HOMEPAGE: Only Hero + SSC 2027 Exam Countdown (Student Reviews, Our App, Teacher Panel, FAQ follow below) */}
      {activePanel === 'home' && (
        <section id="hero" className="relative overflow-hidden max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          {/* Ambient drifting plum-mauve glow orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-8 w-80 h-80 rounded-full bg-[#d5a3c6]/22 dark:bg-[#8d6c88]/20 blur-3xl animate-sm-orb"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#90507d]/15 dark:bg-[#6b3f62]/20 blur-3xl animate-sm-orb"
            style={{ animationDelay: '-4.5s' }}
          />

          <div className="relative grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div
                className="space-y-3 animate-sm-stagger"
                style={{ '--stagger': 0 } as React.CSSProperties}
              >
                <p className="text-xs font-extrabold tracking-widest uppercase text-[#90507d] dark:text-[#d9a7ca]">
                  SAMIUL METHODS · SSC 2027 BATCH
                </p>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#24171f] dark:text-[#f6f0f4] leading-[1.12]">
                  Learn Smarter. Score Higher. Master SSC with Recorded Classes.
                </h1>
                <p className="text-base sm:text-lg text-[#5b4553] dark:text-[#dcd0d8] max-w-2xl leading-relaxed">
                  ১৪টি বিষয়ের পরিপূর্ণ অধ্যায়ভিত্তিক রেকর্ডেড ক্লাস, ডেইলি প্র্যাকটিস শিট, টাইমড
                  মক এক্সাম এবং লাইভ প্রগ্রেস ট্র্যাকার—উপরের মেনু সেগমেন্ট থেকে যেকোনো প্যানেল খোলো।
                </p>
              </div>

              <div
                className="flex flex-wrap items-center gap-3 animate-sm-stagger"
                style={{ '--stagger': 1 } as React.CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => onSelectPanel('courses')}
                  className="sm-btn-sheen inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-extrabold text-sm shadow-lg shadow-[#90507d]/25 transition-all active:scale-[0.98]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{canAccessCourse ? 'Start Learning' : 'View Courses'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('open');
                    onOpenDemoNotFound();
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-[#24171f] dark:text-[#f6f0f4] font-bold text-sm hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-all active:scale-[0.98]"
                >
                  <Play className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca]" />
                  <span>Watch Demo Class</span>
                </button>
                {!canAccessCourse && !frpbStatus.blocked && (
                  <button
                    type="button"
                    onClick={() => onOpenPayment('bKash')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1d0f19] font-extrabold text-sm transition-all active:scale-[0.98] shadow-md shadow-amber-500/20"
                  >
                    <span>Enroll Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* 4-column Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div
                  style={{ '--stagger': 2 } as React.CSSProperties}
                  className="p-3.5 rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
                >
                  <div className="text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] tabular-nums">
                    12,400+
                  </div>
                  <div className="text-xs text-[#766671] dark:text-[#a3959f] mt-0.5">Students</div>
                </div>
                <div
                  style={{ '--stagger': 3 } as React.CSSProperties}
                  className="p-3.5 rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
                >
                  <div className="text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] tabular-nums">
                    14 Subjects
                  </div>
                  <div className="text-xs text-[#766671] dark:text-[#a3959f] mt-0.5">
                    FRPB-27 Batch
                  </div>
                </div>
                <div
                  style={{ '--stagger': 4 } as React.CSSProperties}
                  className="p-3.5 rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
                >
                  <div className="text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] tabular-nums">
                    98%
                  </div>
                  <div className="text-xs text-[#766671] dark:text-[#a3959f] mt-0.5">
                    Success Rate
                  </div>
                </div>
                <div
                  style={{ '--stagger': 5 } as React.CSSProperties}
                  className="p-3.5 rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] animate-sm-stagger sm-card-lift"
                >
                  <div className="text-xl font-extrabold text-[#90507d] dark:text-[#d9a7ca] tabular-nums">
                    {frpbStatus.enrolled ? 'Active ✓' : frpbStatus.open ? 'Open' : 'Closed'}
                  </div>
                  <div className="text-xs text-[#766671] dark:text-[#a3959f] mt-0.5">
                    Batch Status
                  </div>
                </div>
              </div>
            </div>

            {/* Live SSC 2027 Exam Countdown Card */}
            <div id="countdown" className="lg:col-span-5">
              <div className="relative p-[2px] rounded-3xl overflow-hidden shadow-2xl shadow-[#90507d]/20 sm-card-lift">
                <div
                  aria-hidden="true"
                  className="sm-routine-conic animate-sm-spin-slow pointer-events-none absolute left-1/2 top-1/2 w-[210%] aspect-square -translate-x-1/2 -translate-y-1/2"
                />
                <div className="relative rounded-[22px] p-6 sm:p-7 bg-[radial-gradient(circle_at_50%_0%,#3b1e35,#1b0f1a_60%,#0d080d)] text-[#f6f0f4] space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#f6c453]">
                        SSC 2027 EXAM COUNTDOWN
                      </p>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                        বোর্ড পরীক্ষার বাকি সময়
                      </h2>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-[#f6c453]/15 border border-[#f6c453]/40 text-[#f6c453] flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 text-center">
                    {[
                      { label: 'Days', bn: 'দিন', val: countdown.days },
                      { label: 'Hours', bn: 'ঘণ্টা', val: countdown.hours },
                      { label: 'Mins', bn: 'মিনিট', val: countdown.mins },
                      { label: 'Secs', bn: 'সেকেন্ড', val: countdown.secs },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-white/8 border border-white/15 backdrop-blur-md"
                      >
                        <div className="text-xl sm:text-3xl font-extrabold font-mono-nums text-[#f9d976]">
                          {toBanglaDigits(String(item.val).padStart(2, '0'))}
                        </div>
                        <div className="text-[10px] sm:text-[11px] font-bold text-[#e8cde0] mt-0.5">
                          {item.bn}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-black/30 border border-white/10 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[#e8cde0]">লক্ষ্য: ১৪ মার্চ ২০২৭, সকাল ১০:০০ (ঢাকা)</span>
                    <span className="font-extrabold text-[#f6c453] shrink-0">FRPB-27</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectPanel('routine')}
                      className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/16 border border-white/20 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#f6c453]" />
                      <span>ক্লাস রুটিন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectPanel('practice')}
                      className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#f9d976] via-[#f6c453] to-[#d99b38] text-[#1d0f19] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:brightness-105 transition-all"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>প্র্যাকটিস ও এক্সাম</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* COURSES PANEL: Courses Banner & 14-Subject Class Library */}
      {activePanel === 'courses' && (
      <section id="courses" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
              FRPB-27 RECORDED COURSE
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
              ১৪টি বিষয়ের সম্পূর্ণ ক্লাস লাইব্রেরি
            </h2>
            <p className="text-sm text-[#766671] dark:text-[#a3959f] mt-1 tabular-nums">
              {canAccessCourse
                ? `তোমার প্রগ্রেস: ${toBanglaDigits(completedChapters)} / ${toBanglaDigits(totalChapters)} অধ্যায় সম্পন্ন`
                : 'কোর্সটি এনরোল করলে ১৪টি বিষয় ও সকল অধ্যায়ের রেকর্ডেড ক্লাস আনলক হবে।'}
            </p>
          </div>

          {/* Banglish Phonetic Search — visible ONLY after enrollment */}
          {canAccessCourse && (
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-[#766671] dark:text-[#a3959f] absolute left-3.5 top-3.5" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="অধ্যায় খুঁজো (যেমন: goti, vector, cholobiddut)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-sm text-[#24171f] dark:text-[#f6f0f4] placeholder:text-[#766671]/70 focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d5a3c6]"
              />
              {searchHits.length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-30 rounded-xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.18)] shadow-xl overflow-hidden max-h-72 overflow-y-auto animate-sm-rise">
                  {searchHits.map((hit) => (
                    <button
                      key={`${hit.subjectKey}-${hit.chapterIndex}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        handleSubjectClick(hit.subjectKey, hit.chapterIndex, 0);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#ecdfe8]/70 dark:hover:bg-[#2a212b] border-b last:border-b-0 border-[rgba(90,40,75,0.1)] dark:border-[rgba(232,205,224,0.08)] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#90507d] dark:text-[#d9a7ca]">
                          {hit.subjectBn}
                        </div>
                        <div className="text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4]">
                          {hit.title}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#766671] dark:text-[#a3959f] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* FRPB-27 Course Banner: Visible to everyone; Free + Enroll Now before enrollment, Enrolled + Start Learning after enrollment */}
        <div className="rounded-3xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shadow-xl overflow-hidden grid lg:grid-cols-12 items-stretch animate-sm-rise">
          <div className="lg:col-span-5 flex flex-col bg-[#180d17] group">
            <div className="relative aspect-[16/9] w-full flex-1 flex items-center justify-center overflow-hidden bg-[#180d17]">
              <img
                src={FRPB_PLUM_THUMBNAIL}
                alt="FRPB-27 Batch Preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
            <div className="px-4 py-3 bg-[#150f14] border-t border-white/10 flex items-center gap-2.5 text-white">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  canAccessCourse
                    ? 'bg-emerald-500/90 text-[#0d0a0e]'
                    : 'bg-amber-400/90 text-[#1d0f19]'
                }`}
              >
                {canAccessCourse ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#d9a7ca]">
                  {canAccessCourse ? '14 SUBJECTS UNLOCKED' : 'SSC 2027 SCIENCE GROUP'}
                </div>
                <div className="text-xs sm:text-sm font-extrabold truncate">
                  Final Revision Premium Batch (FRPB-27)
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                {canAccessCourse ? 'ENROLLED BATCH · FRPB-27' : 'SCIENCE GROUP · FRPB-27'}
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] leading-snug">
                {canAccessCourse
                  ? 'স্বাগতম! FRPB-27 এর ১৪টি বিষয়ের সব ক্লাস তোমার জন্য আনলক হয়েছে'
                  : 'SSC 2027 Final Revision & Practice Batch (১৪টি বিষয়)'}
              </h3>
              <p className="text-xs sm:text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed">
                {frpbStatus.blocked
                  ? 'তোমার অ্যাকাউন্টটি ব্লক রয়েছে। বিস্তারিত জানতে সরাসরি মেসেজ সেকশনে যোগাযোগ করো।'
                  : canAccessCourse
                    ? 'নিচের যেকোনো বিষয়ে ট্যাপ করে অধ্যায়ভিত্তিক রেকর্ডেড ক্লাস, হ্যান্ডনোট এবং মক এক্সাম শুরু করো।'
                    : `Physics, Chemistry, Biology, Higher Math, General Math, Bangla, English সহ ১৪টি বিষয়ের পরিপূর্ণ রেকর্ডেড ক্লাস ও হ্যান্ডনোট। অ্যাক্সেস কোড থাকলে সম্পূর্ণ ফ্রি, অথবা কোর্স ফি মাত্র ৳${toBanglaDigits(basePrice || 490)}!`}
              </p>
            </div>

            {!frpbStatus.blocked && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (canAccessCourse) {
                        setCoursesExpanded(true);
                        document.getElementById('subject-library')?.scrollIntoView({ behavior: 'smooth' });
                        return;
                      }
                      if (!user) onOpenAuth('অ্যাক্সেস কোড দিতে আগে লগইন করো।');
                      else onOpenFrpbEnroll();
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border transition-all active:scale-[0.97] ${
                      canAccessCourse
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                        : 'bg-[#ecdfe8] dark:bg-[#2a212b] border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.2)] text-[#90507d] dark:text-[#d9a7ca] hover:opacity-90'
                    }`}
                  >
                    {canAccessCourse ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Enrolled ✓</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Free (Access Code)</span>
                      </>
                    )}
                  </button>

                  {canAccessCourse ? (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        setCoursesExpanded(true);
                        document.getElementById('subject-library')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="sm-btn-sheen inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs sm:text-sm font-extrabold shadow-md shadow-[#90507d]/25 transition-all active:scale-[0.98]"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Learning</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenPayment('bKash')}
                      className="sm-btn-sheen inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs sm:text-sm font-extrabold shadow-md shadow-[#90507d]/25 transition-all active:scale-[0.98]"
                    >
                      <span>Enroll Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {!canAccessCourse && (
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        onOpenDemoNotFound();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#766671] dark:text-[#a3959f] text-xs font-bold hover:bg-[#ecdfe8]/50 dark:hover:bg-[#2a212b]/50 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 text-[#90507d] dark:text-[#d9a7ca]" />
                      <span>Watch Demo Class</span>
                    </button>
                  )}
                </div>

                {!canAccessCourse && (
                  <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                    কোর্সে এনরোল করার পরই নিচের ১৪টি বিষয় ও অধ্যায়ের ক্লাস আনলক হবে।
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {!canAccessCourse ? (
          <div className="rounded-2xl bg-white/80 dark:bg-[#151016]/80 backdrop-blur-md border border-dashed border-[rgba(90,40,75,0.28)] dark:border-[rgba(232,205,224,0.22)] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                  ক্লাস লাইব্রেরি লক করা আছে (Enrolled Only)
                </h3>
                <p className="text-xs sm:text-sm text-[#766671] dark:text-[#a3959f] leading-relaxed">
                  {frpbStatus.blocked
                    ? 'তোমার অ্যাকাউন্টটি ব্লক করা রয়েছে, তাই কোনো ক্লাস দেখা যাবে না।'
                    : 'FRPB-27 ব্যাচে এনরোল করা ছাড়া ১৪টি বিষয়ের কোনো ক্লাস, নোট বা অধ্যায় দেখা যাবে না।'}
                </p>
              </div>
            </div>
            {!frpbStatus.blocked && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {frpbStatus.open && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) onOpenAuth('অ্যাক্সেস কোড দিতে আগে লগইন করো।');
                      else onOpenFrpbEnroll();
                    }}
                    className="px-4 py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#90507d] dark:text-[#d9a7ca] text-xs font-extrabold border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)]"
                  >
                    Free (Access Code)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenPayment('bKash')}
                  className="sm-btn-sheen px-5 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-extrabold"
                >
                  Enroll Now
                </button>
              </div>
            )}
          </div>
        ) : (
          <div id="subject-library" className="space-y-6">
            {/* Continuous Horizontal 14-Subject Animated Highlight Marquee */}
            <div className="sm-marquee-wrap overflow-hidden rounded-2xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/75 dark:bg-[#151016]/75 backdrop-blur-md py-2.5">
              <div className="sm-marquee-track gap-3 px-3">
                {[...subjectList, ...subjectList].map((sub, i) => (
                  <button
                    key={`${sub.key}-mq-${i}`}
                    type="button"
                    onClick={() => handleSubjectClick(sub.key, null, 0)}
                    className="group inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6] transition-all shrink-0 active:scale-95"
                  >
                    <span
                      className="relative w-8 h-8 rounded-lg text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-sm overflow-hidden animate-sm-bg group-hover:scale-110 transition-transform"
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${sub.g[0]}, ${sub.g[1]}, ${sub.g[0]})`,
                      }}
                    >
                      <span className="relative z-10">{sub.ic}</span>
                    </span>
                    <span className="text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] whitespace-nowrap">
                      {sub.bn}
                    </span>
                    <span className="text-[10px] font-mono-nums text-[#766671] dark:text-[#a3959f]">
                      {toBanglaDigits(sub.ch.length)} ch
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Resume Last Class Banner */}
            {lastSubject && lastChapter && (
              <div className="p-4 rounded-2xl bg-[#ecdfe8]/80 dark:bg-[#2a212b]/80 border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] flex flex-wrap items-center justify-between gap-3 animate-sm-rise sm-card-lift">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                      সবশেষ দেখা ক্লাস থেকে চালিয়ে যাও
                    </span>
                    <div className="text-sm font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                      {lastSubject.bn} · {chapterHeading(lastChapter)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleSubjectClick(
                      lastWatched!.s,
                      lastWatched!.c,
                      lastWatched!.i || 0,
                    )
                  }
                  className="sm-btn-sheen px-4 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-extrabold transition-all active:scale-[0.98]"
                >
                  চালিয়ে যাও →
                </button>
              </div>
            )}

            {/* Bookmarked Chapters Quick Access */}
            {(() => {
              const bmEntries = Object.entries(liveData['sm-bm'] || {})
                .filter(([, val]) => val === 1)
                .map(([key]) => {
                  const [subKey, idxStr] = key.split(':');
                  const sub = subjects[subKey];
                  const idx = Number(idxStr);
                  const ch = sub?.ch[idx];
                  return sub && ch ? { key, sub, idx, ch } : null;
                })
                .filter(Boolean) as Array<{
                  key: string;
                  sub: SubjectData;
                  idx: number;
                  ch: SubjectData['ch'][number];
                }>;
              if (bmEntries.length === 0) return null;
              return (
                <div className="p-4 rounded-2xl bg-amber-500/8 dark:bg-amber-500/10 border border-amber-500/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-amber-700 dark:text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                      <span>বুকমার্ক করা রিভিশন অধ্যায় ({toBanglaDigits(bmEntries.length)})</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {bmEntries.slice(0, 8).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleSubjectClick(item.sub.key, item.idx, 0)}
                        className="px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#151016]/90 border border-amber-500/25 text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] hover:border-amber-500 transition-colors text-left"
                      >
                        <span className="text-[#90507d] dark:text-[#d9a7ca]">{item.sub.bn}:</span>{' '}
                        {item.ch.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Subject Library Header */}
            <div className="p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
                  <Unlock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] text-base">
                    SSC 2027 Final Revision &amp; Practice Batch (FRPB-27)
                  </h3>
                  <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                    তোমার জন্য সব ক্লাস আনলক করা আছে। যেকোনো বিষয়ে ট্যাপ করে ক্লাস দেখো।
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCoursesExpanded((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold inline-flex items-center gap-1"
              >
                <span>{coursesExpanded ? 'Collapse' : 'Show All'}</span>
                {coursesExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* 14-Subject Cards Grid with Premium Animated Logo Thumbnails */}
            {coursesExpanded && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {subjectList.map((sub, idx) => {
                  const vp = liveData['sm-vp2'] || {};
                  const done = sub.ch.filter((_, i) => vp[`${sub.key}:${i}`] === 1).length;
                  const pct = sub.ch.length ? Math.round((done / sub.ch.length) * 100) : 0;

                  return (
                    <button
                      key={sub.key}
                      type="button"
                      onClick={() => handleSubjectClick(sub.key, null, 0)}
                      style={{ '--stagger': Math.min(idx, 10) } as React.CSSProperties}
                      className="text-left group rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6] overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col animate-sm-stagger sm-card-lift active:scale-[0.985]"
                    >
                      <div
                        className="relative p-4 text-white flex items-center justify-between overflow-hidden animate-sm-bg"
                        style={{
                          backgroundImage: `linear-gradient(135deg, ${sub.g[0]}, ${sub.g[1]}, ${sub.g[0]})`,
                        }}
                      >
                        {/* Animated sweeping highlight & rotating orbital halo */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-6 -top-6 w-24 h-24 rounded-full border border-white/25 animate-sm-spin-slow opacity-50 group-hover:opacity-90 transition-opacity"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/15"
                        />
                        <div className="relative z-10 min-w-0 pr-2">
                          <span className="text-[10px] font-bold tracking-widest uppercase text-white/80 block">
                            {sub.en}
                          </span>
                          <h3 className="text-base font-extrabold leading-snug mt-0.5 truncate">
                            {sub.bn}
                          </h3>
                        </div>
                        <div className="relative z-10 w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 shadow-lg flex items-center justify-center text-xl font-bold shrink-0 animate-sm-icon-orbit group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300">
                          <span className="drop-shadow">{sub.ic}</span>
                        </div>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between text-xs text-[#766671] dark:text-[#a3959f] tabular-nums">
                          <span>{toBanglaDigits(sub.ch.length)}টি অধ্যায়</span>
                          <span className="font-semibold">
                            {toBanglaDigits(done)}/{toBanglaDigits(sub.ch.length)} ({toBanglaDigits(pct)}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#ecdfe8] dark:bg-[#2a212b] overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:to-[#d5a3c6] transition-all duration-500 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* PRACTICE & EXAM PANEL: Daily Study Tracker + Practice Sheets & Mock Exams */}
      {activePanel === 'practice' && (
      <section id="practice" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
            DAILY STUDY HUB
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
            প্র্যাকটিস, স্টাডি ট্র্যাকার ও মক এক্সাম
          </h2>
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {/* Study Streak & Routine Class Progress Checklist (.px-pg equivalent) */}
          <div
            style={{ '--stagger': 0 } as React.CSSProperties}
            className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4 flex flex-col justify-between animate-sm-stagger sm-card-lift"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    CLASS &amp; STUDY TRACKER
                  </span>
                  <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-0.5 tabular-nums">
                    {canAccessCourse
                      ? `${toBanglaDigits(routineClasses.length)}টি ক্লাসের ${toBanglaDigits(completedRoutineCount)}টি শেষ`
                      : `${toBanglaDigits(streakCount)} দিনের ধারাবাহিকতা`}
                  </h3>
                  <p className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
                    স্টাডি স্ট্রিক: {toBanglaDigits(streakCount)} দিন 🔥
                  </p>
                </div>
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
                    <circle
                      cx="24"
                      cy="24"
                      r="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      className="text-amber-100 dark:text-amber-950/70"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 20}
                      strokeDashoffset={
                        2 * Math.PI * 20 * (1 - (canAccessCourse ? routinePct / 100 : Math.min(streakCount, 7) / 7))
                      }
                      className="text-[#f6c453] transition-all duration-700 ease-out"
                    />
                  </svg>
                  <span className="text-xs font-extrabold font-mono-nums text-[#24171f] dark:text-[#f6f0f4] absolute">
                    {toBanglaDigits(canAccessCourse ? routinePct : Math.round((Math.min(streakCount, 7) / 7) * 100))}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {last7Days.map((iso) => {
                  const done = Boolean(studyMap[iso]);
                  const isToday = iso === todayIso;
                  return (
                    <div
                      key={iso}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        done
                          ? 'bg-gradient-to-b from-[#f9d976] to-[#f6c453] border-[#d99b38] text-[#1d0f19] font-bold'
                          : isToday
                            ? 'border-[#90507d] dark:border-[#d5a3c6] bg-[#ecdfe8]/70 dark:bg-[#2a212b]/80 text-[#24171f] dark:text-[#f6f0f4]'
                            : 'border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] bg-[#f4eef2] dark:bg-[#0d0a0e] text-[#766671] dark:text-[#a3959f]'
                      }`}
                    >
                      <div className="text-[10px] font-mono-nums">{toBanglaDigits(Number(iso.slice(8)))}</div>
                      <div className="mt-1 flex justify-center">
                        {done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1d0f19] animate-sm-pop" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 opacity-40" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {canAccessCourse ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {routineClasses.map((row) => {
                    const key = `${row[0]}${row[1]}`;
                    const done = Boolean(studyMap[key]);
                    const future = row[0] > todayIso;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={future}
                        onClick={() => handleToggleRoutineClass(row[0], row[1])}
                        className={`w-full px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between gap-2 transition-all ${
                          done
                            ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-700 dark:text-emerald-300 font-bold'
                            : future
                              ? 'bg-[#f4eef2]/60 dark:bg-[#0d0a0e]/40 border-[rgba(90,40,75,0.12)] dark:border-[rgba(232,205,224,0.1)] text-[#766671] dark:text-[#a3959f] opacity-55 cursor-not-allowed'
                              : 'bg-[#f4eef2]/85 dark:bg-[#0d0a0e]/75 border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-[#24171f] dark:text-[#f6f0f4] hover:border-[#90507d] dark:hover:border-[#d5a3c6]'
                        }`}
                      >
                        <span className="truncate font-semibold">
                          {toBanglaDigits(Number(row[0].slice(8)))} · {row[1]}
                        </span>
                        <span className="shrink-0 font-bold">
                          {done ? '✓' : future ? '🔒' : '○'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#766671] dark:text-[#a3959f] leading-relaxed">
                  এনরোল করা শিক্ষার্থীরা রুটিনের প্রতিটি ক্লাস শেষ করে এখানে টিক মার্ক সেভ রাখতে পারবে।
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleTodayStudy}
              className={`w-full py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                !canAccessCourse
                  ? 'bg-[#24171f] dark:bg-[#2a212b] text-white dark:text-[#f6f0f4] hover:opacity-90'
                  : studyMap[todayIso]
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'sm-btn-sheen bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
              }`}
            >
              {!canAccessCourse && <Lock className="w-3.5 h-3.5" />}
              <span>
                {!canAccessCourse
                  ? 'এনরোল করলে ট্র্যাকার আনলক হবে'
                  : studyMap[todayIso]
                    ? 'আজকের স্টাডি সম্পন্ন ✓'
                    : 'আজকের পড়া সম্পন্ন মার্ক করো'}
              </span>
            </button>
          </div>

          {/* Practice Sheets & Mock Exams */}
          <div
            style={{ '--stagger': 2 } as React.CSSProperties}
            className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4 flex flex-col justify-between animate-sm-stagger sm-card-lift"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  PRACTICE SHEETS & EXAMS
                </span>
                {canAccessCourse ? (
                  <GraduationCap className="w-4 h-4 text-[#766671] dark:text-[#a3959f]" />
                ) : (
                  <Lock className="w-4 h-4 text-amber-500" />
                )}
              </div>

              {canAccessCourse ? (
                <div className="space-y-2">
                  {PRACTICE_SHEETS.map((sheet, idx) => {
                    const done = (liveData['sm-ps'] || []).includes(idx);
                    return (
                      <button
                        key={`${sheet.sub}-${sheet.ch}`}
                        type="button"
                        onClick={() => handleTogglePracticeSheet(idx)}
                        className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-all active:scale-[0.98] ${
                          done
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                            : 'bg-[#f4eef2]/80 dark:bg-[#0d0a0e]/70 border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] hover:border-[#90507d] dark:hover:border-[#d5a3c6]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-[#24171f] dark:text-[#f6f0f4]">
                            {sheet.sub} · {sheet.ch}
                          </div>
                          <div className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
                            {toBanglaDigits(sheet.cq)} CQ · {toBanglaDigits(sheet.mcq)} MCQ
                          </div>
                        </div>
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 animate-sm-pop" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#766671] dark:text-[#a3959f] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-dashed border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.18)] text-center space-y-2.5">
                  <div className="w-10 h-10 mx-auto rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                    প্র্যাকটিস শিট ও মক এক্সাম লক করা আছে
                  </div>
                  <p className="text-[11px] text-[#766671] dark:text-[#a3959f] leading-relaxed">
                    FRPB-27 ব্যাচে এনরোল করা শিক্ষার্থীরা সকল CQ/MCQ শিট ও টাইমড মক এক্সাম ব্যবহার করতে পারবে।
                  </p>
                </div>
              )}
            </div>

            {canAccessCourse ? (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('open');
                    onOpenExam('SSC লাইভ মক এক্সাম', generateRandomMockQuiz());
                  }}
                  className="sm-btn-sheen py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1d0f19] text-xs font-extrabold transition-all active:scale-[0.97]"
                >
                  Random Mock Exam
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const qs = parseChapterExam('জীবের প্রজনন');
                    if (qs) {
                      playSfx('open');
                      onOpenExam('জীবের প্রজনন — স্পেশাল Exam', qs);
                    }
                  }}
                  className="py-2.5 px-3 rounded-xl bg-[#24171f] dark:bg-[#2a212b] text-white dark:text-[#f6f0f4] text-xs font-extrabold hover:opacity-90 transition-all active:scale-[0.97]"
                >
                  জীবের প্রজনন Exam
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenPayment('bKash')}
                className="sm-btn-sheen w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Enroll Now to Unlock</span>
              </button>
            )}
          </div>
        </div>

        {/* Real Exam Result History & Weak Topic Hint */}
        {(() => {
          const examHistory = [...(liveData['sm-exams'] || [])].reverse();
          if (examHistory.length === 0) return null;
          const lowest = examHistory.reduce((min, cur) => (cur.pct < min.pct ? cur : min), examHistory[0]);
          const avg = Math.round(
            examHistory.reduce((sum, cur) => sum + cur.pct, 0) / examHistory.length,
          );
          return (
            <div className="p-5 sm:p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm sm:text-base font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                    এক্সাম রেজাল্ট হিস্ট্রি ({toBanglaDigits(examHistory.length)})
                  </h3>
                </div>
                <span className="text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] tabular-nums">
                  গড় স্কোর: {toBanglaDigits(avg)}%
                </span>
              </div>

              {lowest.pct < 75 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-800 dark:text-amber-200 font-semibold">
                  রিভিশন টিপস: <strong>{lowest.title}</strong>-এ স্কোর ছিল {toBanglaDigits(lowest.pct)}% — এটি আবার প্র্যাকটিস করলে ভালো করবে।
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {examHistory.slice(0, 6).map((ex, i) => (
                  <div
                    key={`${ex.at}-${i}`}
                    className="p-3 rounded-xl bg-[#f4eef2]/85 dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#24171f] dark:text-[#f6f0f4] truncate">
                        {ex.title}
                      </div>
                      <div className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
                        {toBanglaDigits(ex.score)}/{toBanglaDigits(ex.total)} · {new Date(ex.at).toLocaleDateString('bn-BD')}
                      </div>
                    </div>
                    <span
                      className={`font-mono-nums font-extrabold shrink-0 ${
                        ex.pct >= 80
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ex.pct >= 50
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {toBanglaDigits(ex.pct)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Global Weekly Leaderboard (public-safe Top 15 via Supabase RPC) */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Trophy className="w-4 h-4 shrink-0 text-[#90507d] dark:text-[#d9a7ca]" />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                  গ্লোবাল লিডারবোর্ড (Top 15)
                </h3>
                <p className="text-[11px] text-[#766671] dark:text-[#a3959f]">
                  সম্পন্ন অধ্যায় ও মক এক্সাম স্কোর অনুযায়ী লাইভ র‍্যাংকিং (কোনো ব্যক্তিগত তথ্য দেখানো হয় না)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadLeaderboard()}
              disabled={leaderboardLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-bold hover:opacity-90 disabled:opacity-60 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${leaderboardLoading ? 'animate-spin' : ''}`} />
              <span>রিফ্রেশ</span>
            </button>
          </div>

          {leaderboardNeedsSql ? (
            <div className="p-4 rounded-xl bg-[#f4eef2]/85 dark:bg-[#0d0a0e]/70 border border-dashed border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.18)] text-xs text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed">
              লিডারবোর্ড এখনও অ্যাক্টিভ হয়নি। Supabase SQL Editor-এ <code className="font-mono-nums font-bold">export/supabase_pack.sql</code> রান করলে এখানে রিয়েল র‍্যাংকিং দেখাবে।
            </div>
          ) : leaderboardLoading && leaderboard.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#766671] dark:text-[#a3959f]">
              লিডারবোর্ড লোড হচ্ছে...
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#f4eef2]/85 dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-center text-xs text-[#766671] dark:text-[#a3959f]">
              এখনও কোনো শিক্ষার্থীর প্রগ্রেস বা এক্সাম স্কোর জমা হয়নি। প্রথম হয়ে র‍্যাংক #১-এ চলে যাও!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {leaderboard.map((row) => {
                const medalColor =
                  row.rank === 1
                    ? 'bg-amber-400 text-[#1d0f19]'
                    : row.rank === 2
                      ? 'bg-slate-300 text-[#1d0f19]'
                      : row.rank === 3
                        ? 'bg-orange-300 text-[#1d0f19]'
                        : 'bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4]';
                return (
                  <div
                    key={`${row.rank}-${row.name}`}
                    className="p-3 rounded-xl bg-[#f4eef2]/85 dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between gap-2.5 text-xs min-w-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg font-mono-nums font-extrabold text-[11px] flex items-center justify-center shrink-0 ${medalColor}`}
                      >
                        #{toBanglaDigits(row.rank)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] truncate">
                          {row.name}
                        </div>
                        <div className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums truncate">
                          {toBanglaDigits(row.completed)} অধ্যায় · {toBanglaDigits(row.exam_count)} এক্সাম
                          {row.exam_count > 0 ? ` (${toBanglaDigits(row.avg_exam)}%)` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-nums font-extrabold text-[#90507d] dark:text-[#d9a7ca]">
                        {toBanglaDigits(row.score)}
                      </div>
                      <div className="text-[10px] text-[#766671] dark:text-[#a3959f]">pts</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
      )}

      {/* ROUTINE PANEL: Today Spotlight + Signature Plum-Gold Interactive Routine Board */}
      {activePanel === 'routine' && (
        <section id="routine" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          {/* Today Spotlight Banner */}
          <div className="max-w-4xl mx-auto">
            {canAccessCourse ? (
              <div className="relative p-[2px] rounded-2xl overflow-hidden shadow-lg">
                <div
                  aria-hidden="true"
                  className="sm-routine-conic animate-sm-spin-slow absolute left-1/2 top-1/2 w-[220%] aspect-square -translate-x-1/2 -translate-y-1/2"
                />
                <div className="relative rounded-[14px] px-5 py-4 bg-gradient-to-br from-[#361930] via-[#1b0f1a] to-[#0d070c] flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="inline-block px-3 py-0.5 rounded-full bg-[#f6c453] text-[#1d0f19] text-[11px] font-extrabold animate-sm-gold-pulse">
                      আজকের ক্লাস
                    </span>
                    <h3 className="font-teacher-display text-xl font-extrabold text-[#f9d976] leading-snug">
                      {todayRoutine ? todayRoutine[1] : 'আজকের রুটিন নেই'}
                    </h3>
                    <p className="text-xs text-[#e8cde0]">
                      {todayRoutine
                        ? todayRoutine[3]
                          ? `${todayRoutine[2]} · ${todayRoutine[3]}`
                          : 'আজ কোনো ক্লাস নেই'
                        : 'নতুন রুটিনের জন্য অপেক্ষা করো'}
                    </p>
                  </div>
                  <div className="text-xs font-bold text-[#ffe7a8] font-mono-nums bg-white/10 px-3.5 py-2 rounded-xl border border-white/15">
                    {nextClassLabel}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] flex items-center gap-3">
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="text-xs text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed">
                  আজকের ক্লাস ও লাইভ রুটিন কাউন্টডাউন দেখতে FRPB-27 ব্যাচে এনরোল করো।
                </div>
              </div>
            )}
          </div>

          <div className="relative max-w-4xl mx-auto p-[2px] rounded-[28px] overflow-hidden shadow-2xl shadow-[#90507d]/25 sm-card-lift">
            {/* Spinning Conic Plum-Gold Outer Frame */}
            <div
              aria-hidden="true"
              className="sm-routine-conic animate-sm-spin-slow pointer-events-none absolute left-1/2 top-1/2 w-[210%] aspect-square -translate-x-1/2 -translate-y-1/2"
            />

            <div className="relative rounded-[26px] px-4 py-7 sm:px-8 sm:py-8 bg-[radial-gradient(circle_at_50%_0%,#3b1e35,#1b0f1a_58%,#0d080d)] text-[#f6f0f4] text-center space-y-6">
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold tracking-[0.2em] uppercase text-[#d9a7ca]">
                  PREMIUM BATCH · SSC 27
                </p>
                <h3 className="sm-routine-title text-2xl sm:text-4xl font-extrabold tracking-tight uppercase">
                  FINAL REVISION CLASS ROUTINE
                </h3>
                <p className="text-xs sm:text-sm text-[#e8cde0]">
                  ক্লাস আপলোড: {ROUTINE.time} · FRPB-27
                </p>
              </div>

              {canAccessCourse ? (
                <>
                  <ul className="space-y-2.5 text-left">
                    {ROUTINE.rows.map(([dt, sub, ch, teacher], idx) => {
                      const isEven = idx % 2 === 1;
                      const isToday = dt === todayIso;
                      const atMs = Date.parse(`${dt}T${ROUTINE.at}:00+06:00`);
                      const isPassed = Boolean(teacher) && Number.isFinite(atMs) && nowMs >= atMs;
                      const { day, mon } = formatRoutineDateBn(dt);

                      return (
                        <li
                          key={`${dt}-${sub}`}
                          style={{ '--stagger': idx } as React.CSSProperties}
                          onClick={() => {
                            playSfx('open');
                            onOpenRoutine();
                          }}
                          className={`animate-sm-stagger cursor-pointer rounded-2xl border px-3 py-2.5 sm:px-4 sm:py-3 grid grid-cols-[54px_1fr] sm:grid-cols-[58px_1fr_auto_auto] items-center gap-3 transition-all ${
                            isEven
                              ? 'bg-[#fdf4f8] text-[#24171f] border-[#e8cde0]'
                              : 'bg-white/10 text-[#f6f0f4] border-white/15 hover:bg-white/14'
                          } ${isToday ? 'ring-2 ring-[#f6c453] shadow-lg shadow-[#f6c453]/20' : ''} ${
                            !teacher ? 'opacity-65' : ''
                          }`}
                        >
                          {/* Golden Date Box */}
                          <time
                            dateTime={dt}
                            className="row-span-2 sm:row-span-1 grid place-items-center py-1.5 rounded-xl bg-gradient-to-br from-[#f9d976] via-[#f6c453] to-[#d99b38] text-[#1d0f19] leading-tight shadow-sm"
                          >
                            <span className="text-lg font-extrabold font-mono-nums">{day}</span>
                            <span className="text-[11px] font-bold">{mon}</span>
                          </time>

                          {/* Subject & Chapter */}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <strong className="text-sm sm:text-base font-extrabold leading-snug">
                                {sub}
                              </strong>
                              {isToday && (
                                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-600 text-white">
                                  আজ
                                </span>
                              )}
                              {isPassed && !isToday && (
                                <span className="text-[10px] font-bold opacity-75">✓ সম্পন্ন</span>
                              )}
                            </div>
                            <div
                              className={`text-xs sm:text-[13px] truncate ${
                                isEven ? 'text-[#5b4553]' : 'text-[#e8cde0]'
                              }`}
                            >
                              {ch || 'কোনো ক্লাস নেই'}
                            </div>
                          </div>

                          {/* Instructor Name */}
                          <span
                            className={`text-xs font-bold whitespace-nowrap ${
                              isEven ? 'text-[#90507d]' : 'text-[#ffe7a8]'
                            }`}
                          >
                            {teacher || 'ছুটি'}
                          </span>

                          {/* Direct Chapter Exam Button */}
                          {teacher && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playSfx('open');
                                const qs = parseChapterExam(ch) || generateRandomMockQuiz();
                                onOpenExam(`${sub} — ${ch}`, qs);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] text-white text-xs font-extrabold hover:opacity-90 active:scale-95 transition-all whitespace-nowrap shrink-0 justify-self-start sm:justify-self-auto"
                            >
                              📝 Exam
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onOpenRoutine();
                    }}
                    className="animate-sm-gold-pulse inline-flex items-center gap-2 px-7 py-3 rounded-full bg-gradient-to-r from-[#f9d976] via-[#f6c453] to-[#d99b38] text-[#1d0f19] font-extrabold text-xs sm:text-sm shadow-lg hover:brightness-105 transition-all active:scale-[0.98]"
                  >
                    <Download className="w-4 h-4" />
                    <span>ক্লাস রুটিন প্রিভিউ ও PNG ডাউনলোড করো</span>
                  </button>
                </>
              ) : (
                <div className="py-8 px-4 rounded-2xl bg-black/35 border border-dashed border-[#f6c453]/35 space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-[#f6c453]/15 border border-[#f6c453]/40 text-[#f6c453] flex items-center justify-center">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5 max-w-md mx-auto">
                    <h4 className="text-base sm:text-lg font-extrabold text-white">
                      ক্লাস রুটিন দেখতে FRPB-27 ব্যাচে এনরোল করো
                    </h4>
                    <p className="text-xs sm:text-sm text-[#e8cde0] leading-relaxed">
                      এনরোল করা শিক্ষার্থীরাই সাপ্তাহিক ক্লাস রুটিন, প্রতিদিনের নির্ধারিত টপিক, ডিরেক্ট মক এক্সাম ও PNG রুটিন ডাউনলোড করতে পারবে।
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {frpbStatus.open && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) onOpenAuth('অ্যাক্সেস কোড দিতে আগে লগইন করো।');
                          else onOpenFrpbEnroll();
                        }}
                        className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/25 text-[#f6f0f4] text-xs font-extrabold transition-colors"
                      >
                        Free (Access Code)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenPayment('bKash')}
                      className="sm-btn-sheen px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#f9d976] via-[#f6c453] to-[#d99b38] text-[#1d0f19] text-xs sm:text-sm font-extrabold transition-transform active:scale-[0.98]"
                    >
                      Enroll Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* BOOK STORE PANEL: Static Payment Section Removed; Opens Modal Only When Student Clicks to Pay */}
      {activePanel === 'store' && (
      <section id="store" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* SSC 2027 Compact Book Bundle Store */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-col sm:flex-row items-center gap-5 group sm-card-lift">
            <div className="w-full sm:w-44 h-44 rounded-xl overflow-hidden border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] shrink-0">
              <img
                src="/assets/media/store_bundle.jpg"
                alt="SSC 2027 Compact Book Bundle"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                <ShoppingBag className="w-4 h-4" />
                <span>BOOK STORE</span>
              </div>
              <h3 className="text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] leading-snug">
                SSC 2027 Compact Book Bundle
              </h3>
              <p className="text-xs text-[#766671] dark:text-[#a3959f] leading-relaxed">
                সকল অধ্যায়ের শর্ট নোট, ফর্মুলা শিট ও সাজেশন বইয়ের পূর্ণাঙ্গ প্রিন্টেড বান্ডেল।
              </p>
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] font-mono-nums">
                  ৳2250
                </span>
                <span className="text-sm text-[#766671] dark:text-[#a3959f] line-through font-mono-nums">৳3200</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://rakibsclassroom.com/books/checkout"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playSfx('buy')}
                  className="sm-btn-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-extrabold text-xs hover:opacity-95 transition-all active:scale-[0.98]"
                >
                  <span>অর্ডার করতে Checkout-এ যাও</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {!canAccessCourse && !frpbStatus.blocked && (
                  <button
                    type="button"
                    onClick={() => onOpenPayment('bKash')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] hover:bg-[#ecdfe8]/60 dark:hover:bg-[#2a212b]/60 transition-colors"
                  >
                    <span>FRPB-27 কোর্স এনরোল করো</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Free Sohoj Biology PDF Card */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-gradient-to-br from-[#24171f] via-[#2d1d29] to-emerald-950/90 text-white border border-[rgba(232,205,224,0.18)] shadow-lg flex items-center gap-4 sm-card-lift">
            <img
              src="/assets/media/hero_book.jpg"
              alt="সহজ Biology"
              referrerPolicy="no-referrer"
              className="w-24 h-28 rounded-xl object-cover border border-white/15 shrink-0 animate-sm-float shadow-lg"
            />
            <div className="space-y-2.5 min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                FREE STUDY RESOURCE
              </span>
              <h3 className="font-extrabold text-lg leading-snug">
                সহজ Biology — পূর্ণাঙ্গ নোট PDF
              </h3>
              <p className="text-xs text-[#dcd0d8] leading-relaxed">
                লগইন করা শিক্ষার্থীরা সম্পূর্ণ ফ্রিতে অধ্যায়ভিত্তিক Biology হ্যান্ডনোট ডাউনলোড করতে পারবে।
              </p>
              <a
                href="https://share.google/wAPpABqBAJRxFNtMA"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (!user) {
                    e.preventDefault();
                    onOpenAuth('ফ্রি Biology নোট PDF ডাউনলোড করতে আগে লগইন করো।');
                    return;
                  }
                  playSfx('open');
                }}
                className="sm-btn-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0d0a0e] font-extrabold text-xs transition-all active:scale-[0.98]"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>ফ্রি PDF ডাউনলোড</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* MESSAGE SIR PANEL */}
      {activePanel === 'messages' && (
      <section className="max-w-3xl mx-auto px-4 sm:px-6">
          {/* Direct Message to Sir */}
          <div className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#90507d] dark:text-[#d9a7ca]" />
                <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                  স্যারকে সরাসরি মেসেজ করো
                </h3>
              </div>
              <Cloud className="w-4 h-4 text-emerald-500" />
            </div>

            <form onSubmit={handleSendMessage} className="space-y-3">
              <textarea
                rows={3}
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="তোমার সমস্যা, পেমেন্ট প্রশ্ন বা সাজেশন এখানে লিখো..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-sm text-[#24171f] dark:text-[#f6f0f4] placeholder:text-[#766671]/70 focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d5a3c6]"
              />
              <button
                type="submit"
                disabled={sendingMsg}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{sendingMsg ? 'পাঠানো হচ্ছে...' : 'মেসেজ পাঠাও'}</span>
              </button>
            </form>

            {user && messages.length > 0 && (
              <div className="space-y-2.5 pt-2 max-h-60 overflow-y-auto">
                {messages.map((m, i) => (
                  <div
                    key={`${m.id || i}`}
                    style={{ '--stagger': Math.min(i, 6) } as React.CSSProperties}
                    className="p-3 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] space-y-1.5 text-xs animate-sm-stagger"
                  >
                    <p className="text-[#24171f] dark:text-[#f6f0f4] font-medium">{m.body}</p>
                    {m.reply ? (
                      <div className="p-2.5 rounded-lg bg-[#ecdfe8] dark:bg-[#2a212b] text-[#24171f] dark:text-[#d9a7ca] font-semibold">
                        Sir: {m.reply}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#766671] dark:text-[#a3959f]">উত্তরের অপেক্ষায়...</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
      </section>
      )}

      {/* HOMEPAGE: Student Reviews (শিক্ষার্থীদের মতামত) */}
      {activePanel === 'home' && (
      <>
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Student Reviews */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                  শিক্ষার্থীদের মতামত
                </h3>
              </div>
              <Sparkles className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca]" />
            </div>

            {reviewsRequireAuth && !user ? (
              <div className="p-4 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5b4553] dark:text-[#dcd0d8]">
                  শিক্ষার্থীদের রিভিউ দেখতে এবং লিখতে লগইন করো।
                </span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('রিভিউ দেখতে লগইন করো।')}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-bold shrink-0 active:scale-[0.97] transition-transform"
                >
                  Login
                </button>
              </div>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">এখনো কোনো রিভিউ প্রকাশিত হয়নি।</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {reviews.map((rv, i) => (
                  <div
                    key={`${rv.name}-${i}`}
                    style={{ '--stagger': Math.min(i, 6) } as React.CSSProperties}
                    className="p-3.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] space-y-1 animate-sm-stagger sm-card-lift"
                  >
                    <div className="font-bold text-xs text-[#24171f] dark:text-[#f6f0f4]">
                      {rv.name}
                    </div>
                    <p className="text-xs text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed">
                      {rv.body}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitReview} className="flex gap-2 pt-2">
              <input
                type="text"
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="কোর্স সম্পর্কে তোমার অভিজ্ঞতা লিখো..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-sm text-[#24171f] dark:text-[#f6f0f4]"
              />
              <button
                type="submit"
                disabled={sendingReview}
                className="px-4 py-2.5 rounded-xl bg-[#24171f] dark:bg-[#f6f0f4] text-white dark:text-[#1d0f19] text-xs font-extrabold shrink-0 disabled:opacity-50 active:scale-[0.97] transition-transform"
              >
                {sendingReview ? '...' : 'রিভিউ দাও'}
              </button>
            </form>
          </div>
      </section>

      {/* Our Official App Download Section (from original index.html #dlm with animations) */}
      <section id="download" className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1d121d] via-[#151016] to-[#2b182a] border border-[rgba(232,205,224,0.2)] shadow-2xl p-6 sm:p-10 text-[#f6f0f4]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 rounded-full bg-[#90507d]/30 blur-3xl animate-sm-orb"
          />
          <div className="relative grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#f6c453]">
                  OUR APP · ANDROID &amp; WINDOWS
                </p>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white">
                  SAMIUL METHODS
                  <span className="block sm-golden-glow font-teacher-display">
                    Download Our App
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-[#dcd0d8] leading-relaxed">
                  তোমার ক্লাস, প্র্যাকটিস শিট আর মক পরীক্ষা এখন এক অ্যাপে। Android ফোন বা Windows
                  কম্পিউটারের জন্য ডাউনলোড করো, অথবা ফোনে QR scan করো।
                </p>
              </div>

              <div className="flex flex-wrap items-stretch gap-3.5">
                <div className="flex-1 min-w-[210px] space-y-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleAppPackageDownload(
                        'Android',
                        '/SamiulMethod.apk',
                        'SamiulMethod.apk',
                        onToast,
                      )
                    }
                    className="sm-btn-sheen w-full p-3.5 rounded-2xl bg-white/8 hover:bg-white/14 border border-emerald-400/35 hover:border-emerald-300 flex items-center gap-3.5 text-left transition-all sm-card-lift active:scale-[0.98]"
                  >
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 animate-sm-float">
                      <Smartphone className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="block text-[11px] text-[#dcd0d8]">Download for</span>
                      <span className="block text-sm font-extrabold text-white">Android (APK)</span>
                    </div>
                    <Download className="w-4 h-4 text-emerald-300 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void handleAppPackageDownload(
                        'Windows',
                        '/SamiulMethods-Setup.exe',
                        'SamiulMethods-Setup.exe',
                        onToast,
                      )
                    }
                    className="sm-btn-sheen w-full p-3.5 rounded-2xl bg-white/8 hover:bg-white/14 border border-[#d5a3c6]/35 hover:border-[#d5a3c6] flex items-center gap-3.5 text-left transition-all sm-card-lift active:scale-[0.98]"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#d5a3c6]/20 text-[#d9a7ca] flex items-center justify-center shrink-0 animate-sm-float-delayed">
                      <Monitor className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="block text-[11px] text-[#dcd0d8]">Download for</span>
                      <span className="block text-sm font-extrabold text-white">Windows (PC)</span>
                    </div>
                    <Download className="w-4 h-4 text-[#d9a7ca] shrink-0" />
                  </button>
                </div>

                <div className="w-full sm:w-auto p-3 rounded-2xl bg-white text-[#151016] text-center space-y-1.5 shrink-0 shadow-lg flex flex-col items-center justify-center">
                  <img
                    src="/assets/media/app_qr.jpg"
                    alt="QR Code to open Samiul Methods"
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 rounded-xl object-contain"
                  />
                  <span className="text-[11px] font-extrabold text-[#24171f]">
                    Scan করে website খোলো
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenDownload}
                className="inline-flex items-center gap-2 text-xs font-bold text-[#f6c453] hover:underline"
              >
                <span>Open Full App Showcase View →</span>
              </button>
            </div>

            <div className="lg:col-span-6 relative h-[320px] sm:h-[360px] flex items-center justify-center">
              <div className="relative w-full max-w-[350px] h-full">
                <div className="animate-sm-float-delayed absolute right-2 sm:right-4 top-2 w-40 sm:w-44 aspect-[9/18] rounded-[28px] border-[6px] border-[#070508] overflow-hidden shadow-2xl ring-1 ring-white/20 bg-[#0d0a0e]">
                  <img
                    src="/assets/media/app_phone_back.jpg"
                    alt="Samiul Methods Mobile View"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="animate-sm-float absolute left-2 sm:left-4 bottom-2 w-40 sm:w-44 aspect-[9/18] rounded-[28px] border-[6px] border-[#070508] overflow-hidden shadow-2xl ring-1 ring-[#f6c453]/35 bg-[#0d0a0e]">
                  <img
                    src="/assets/media/app_phone_front.jpg"
                    alt="Samiul Methods Mobile App Preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Teachers Panel (Continuous Right-to-Left Marquee, Full-Box Portraits + Golden Aesthetic Typography) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
            MENTOR TEAM
          </p>
          <h2 className="text-2xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
            আমাদের শিক্ষক প্যানেল
          </h2>
        </div>

        <div className="sm-marquee-wrap overflow-hidden rounded-2xl py-2">
          <div
            className="sm-marquee-track gap-4 px-2"
            style={{ '--marquee-duration': '26s' } as React.CSSProperties}
          >
            {[...TEACHERS, ...TEACHERS, ...TEACHERS, ...TEACHERS].map((t, idx) => (
              <div
                key={`${t.name}-${idx}`}
                className="group relative w-60 sm:w-64 h-80 shrink-0 rounded-2xl overflow-hidden border-2 border-[#f6c453]/45 hover:border-[#f6c453]/90 bg-[#151016] shadow-xl sm-card-lift"
              >
                <img
                  src={t.img}
                  alt={t.name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0d0a0e] via-[#150f14]/65 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 text-center space-y-0.5">
                  <h3 className="font-teacher-display font-bold text-lg sm:text-xl leading-snug sm-golden-glow">
                    {t.name}
                  </h3>
                  <p className="font-teacher-display italic text-xs sm:text-sm sm-golden-subglow">
                    {t.role}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="text-center">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
            FREQUENTLY ASKED QUESTIONS
          </p>
          <h2 className="text-2xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
            সাধারণ প্রশ্ন ও উত্তর
          </h2>
        </div>

        <div className="space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] overflow-hidden sm-card-lift"
              >
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tap');
                    setOpenFaqIdx(isOpen ? null : idx);
                  }}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-sm text-[#24171f] dark:text-[#f6f0f4]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#766671] dark:text-[#a3959f] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#90507d] dark:text-[#d9a7ca]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed border-t border-[rgba(90,40,75,0.12)] dark:border-[rgba(232,205,224,0.1)] pt-3 animate-sm-rise">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      </>
      )}

      {/* Footer */}
      <footer className="border-t border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/75 dark:bg-[#151016]/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="font-extrabold text-[#24171f] dark:text-[#f6f0f4]">SAMIUL METHODS</div>
            <p className="text-xs text-[#766671] dark:text-[#a3959f]">
              SSC 2027 Preparation Platform · Powered by Supabase Live Sync
            </p>
            <button
              type="button"
              onPointerDown={startBuildHold}
              onPointerUp={cancelBuildHold}
              onPointerLeave={cancelBuildHold}
              onPointerCancel={cancelBuildHold}
              onBlur={cancelBuildHold}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                  startBuildHold();
                }
              }}
              onKeyUp={cancelBuildHold}
              aria-label="Build identifier"
              className="inline-block text-[11px] font-mono-nums text-[#766671]/70 dark:text-[#a3959f]/50 hover:text-[#90507d] dark:hover:text-[#d9a7ca] select-none touch-none cursor-default transition-opacity active:opacity-50"
            >
              Build v27.4.12 · r4df
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8]">
            <button
              type="button"
              onClick={() => onOpenPolicy('refund')}
              className="hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
            >
              Refund Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('terms')}
              className="hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onOpenPolicy('privacy')}
              className="hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
            >
              Privacy Policy
            </button>
            <a
              href="https://www.facebook.com/share/1CoqX2PEK5/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
            >
              Facebook
            </a>
            <a
              href="https://m.me/1CoqX2PEK5"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
            >
              Messenger
            </a>
          </div>
        </div>
      </footer>

      {/* Compact Floating Quick Routine & Countdown Dock (matching index.html .qm on desktop) */}
      <div className="hidden sm:grid fixed left-5 bottom-5 z-50 justify-items-start gap-2.5">
        {quickDockOpen && (
          <div className="grid gap-2 animate-sm-pop">
            <button
              type="button"
              onClick={() => {
                setQuickDockOpen(false);
                onSelectPanel('routine');
              }}
              className="inline-flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full bg-gradient-to-r from-[#361930] to-[#1b0f1a] border border-[#f6c453]/50 text-[#f6f0f4] text-xs font-extrabold shadow-xl hover:border-[#f6c453] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-white/10 text-[#f6c453] flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </span>
              <span>ক্লাস রুটিন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickDockOpen(false);
                onSelectPanel('home');
                window.setTimeout(() => {
                  document.getElementById('countdown')?.scrollIntoView({ behavior: 'smooth' });
                }, 80);
              }}
              className="inline-flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full bg-gradient-to-r from-[#361930] to-[#1b0f1a] border border-[#f6c453]/50 text-[#f6f0f4] text-xs font-extrabold shadow-xl hover:border-[#f6c453] transition-colors"
            >
              <span className="w-7 h-7 rounded-full bg-white/10 text-[#f6c453] flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </span>
              <span>কাউন্টডাউন</span>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            playSfx('tap');
            setQuickDockOpen((v) => !v);
          }}
          aria-expanded={quickDockOpen}
          aria-label="রুটিন ও কাউন্টডাউন মেনু"
          className={`w-12 h-12 rounded-full bg-gradient-to-br from-[#f9d976] via-[#f6c453] to-[#d99b38] text-[#1d0f19] shadow-lg shadow-[#f6c453]/30 flex items-center justify-center transition-transform duration-300 ${
            quickDockOpen ? 'rotate-180' : 'animate-sm-gold-pulse'
          }`}
        >
          <Calendar className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
