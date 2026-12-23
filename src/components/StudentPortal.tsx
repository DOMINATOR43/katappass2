import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Flame,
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
} from 'lucide-react';
import {
  type SubjectData,
  type MockQuestion,
  ROUTINE,
  PRACTICE_SHEETS,
  TEACHERS,
  FAQ_ITEMS,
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
  sendMessage,
  submitReview,
} from '../lib/supabase';
import { playSfx } from '../lib/sound';
import type { PolicyKey, ToastTone } from './UiPrimitives';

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
  onToast: (msg: string, tone?: ToastTone) => void;
}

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
  onToast,
}: StudentPortalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [coursesExpanded, setCoursesExpanded] = useState(true);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [sendingReview, setSendingReview] = useState(false);
  const holdTimerRef = useRef<number | null>(null);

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

  // Live SSC 2027 Countdown
  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, SSC_EXAM_DATE - Date.now());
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
    () => ROUTINE.rows.find((r) => r[0] === todayIso) || ROUTINE.rows[0],
    [todayIso],
  );

  const lastWatched = liveData['sm-last2'];
  const lastSubject = lastWatched ? subjects[lastWatched.s] : null;
  const lastChapter =
    lastSubject && typeof lastWatched?.c === 'number'
      ? lastSubject.ch[lastWatched.c]
      : null;

  const canAccessCourse = !frpbStatus.blocked && (frpbStatus.enrolled || !frpbStatus.open);

  const handleSubjectClick = (subKey: string, chIdx: number | null = null, vIdx = 0) => {
    if (frpbStatus.blocked) {
      onToast('তোমার অ্যাকাউন্টটি ব্লক করা হয়েছে।', 'error');
      return;
    }
    if (!user && !frpbStatus.enrolled) {
      onOpenAuth('কোর্সের ক্লাস দেখতে লগইন করো অথবা ডেমো ক্লাস দেখো।');
      return;
    }
    if (!canAccessCourse && frpbStatus.open) {
      playSfx('lock');
      onOpenFrpbEnroll();
      return;
    }
    onOpenCourse(subKey, chIdx, vIdx);
  };

  const handleToggleTodayStudy = () => {
    if (!user) {
      onOpenAuth('স্টাডি স্ট্রিক লাইভ সেভ করতে লগইন করো।');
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

  const handleTogglePracticeSheet = (index: number) => {
    if (!user) {
      onOpenAuth('প্র্যাকটিস শিট প্রগ্রেস সেভ করতে লগইন করো।');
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
    <div className="space-y-16 pb-16">
      {/* Compact Workspace Toolbar */}
      <div className="border-b border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] bg-white/75 dark:bg-[#151016]/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 text-[#5b4553] dark:text-[#dcd0d8]">
            <span className="font-bold text-[#24171f] dark:text-[#f6f0f4]">SSC 2027 · FRPB-27</span>
            <span>·</span>
            <span className="tabular-nums">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNotice}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#90507d] dark:text-[#d9a7ca] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold transition-colors"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Notice</span>
            </button>
            {user && (
              <button
                type="button"
                onClick={onSyncNow}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSfx}
              className="p-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors"
              aria-label={sfxOn ? 'Mute sound effects' : 'Enable sound effects'}
              title={sfxOn ? 'Sound On' : 'Sound Off'}
            >
              {sfxOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/90 dark:bg-[#151016]/90 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] font-semibold transition-colors"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-[#90507d]" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Section */}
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
                মক এক্সাম এবং লাইভ প্রগ্রেস ট্র্যাকার—সবকিছু এক জায়গায়।
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-3 animate-sm-stagger"
              style={{ '--stagger': 1 } as React.CSSProperties}
            >
              <a
                href="#courses"
                onClick={() => playSfx('tap')}
                className="sm-btn-sheen inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-extrabold text-sm shadow-lg shadow-[#90507d]/25 transition-all active:scale-[0.98]"
              >
                <BookOpen className="w-4 h-4" />
                <span>View Courses</span>
              </a>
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
              {user && !frpbStatus.enrolled && frpbStatus.open && (
                <button
                  type="button"
                  onClick={onOpenFrpbEnroll}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1d0f19] font-extrabold text-sm transition-all active:scale-[0.98] shadow-md shadow-amber-500/20"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>Access Code দাও</span>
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

          {/* Featured Cards Column */}
          <div className="lg:col-span-5 grid sm:grid-cols-2 lg:grid-cols-1 gap-4">
            {/* Course Batch Thumbnail Preview (Original FRPB Thumbnail -> Demo Not Found) */}
            <button
              type="button"
              onClick={() => {
                playSfx('open');
                onOpenDemoNotFound();
              }}
              style={{ '--stagger': 1 } as React.CSSProperties}
              className="group relative aspect-video w-full rounded-2xl overflow-hidden border border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.18)] shadow-lg text-left animate-sm-stagger sm-card-lift"
            >
              <img
                src="/assets/media/frpb_thumbnail.jpg"
                alt="FRPB-27 Batch Thumbnail"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#150f14]/85 via-transparent to-transparent flex items-end justify-between p-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#d9a7ca]">
                    FRPB-27 · DEMO CLASS
                  </span>
                  <div className="text-sm font-extrabold text-white">
                    SSC 2027 Recorded Batch Preview
                  </div>
                </div>
                <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#d5a3c6] to-[#90507d] text-[#1d0f19] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Play className="w-4 h-4 fill-[#1d0f19] ml-0.5" />
                </span>
              </div>
            </button>

            {/* Instructor Spotlight with rotating plum-mauve conic ring */}
            <div
              style={{ '--stagger': 2 } as React.CSSProperties}
              className="p-5 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] shadow-sm flex items-center gap-4 animate-sm-stagger sm-card-lift"
            >
              <div className="relative w-18 h-18 p-[3px] rounded-2xl shrink-0 overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-[-40%] bg-[conic-gradient(from_0deg,#8d6c88,#d5a3c6,#f6f0f4,#90507d,#8d6c88)] animate-sm-spin-slow"
                />
                <img
                  src="/assets/media/teacher_1.jpg"
                  alt="Samiul Sir"
                  referrerPolicy="no-referrer"
                  className="relative w-full h-full rounded-[13px] object-cover bg-[#151016] border-2 border-white dark:border-[#151016]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                  Lead Instructor
                </p>
                <h3 className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] text-base">
                  Samiul Sir
                </h3>
                <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                  Owner of Samiul Methods · SSC Science Specialist
                </p>
              </div>
            </div>

            {/* Free Sohoj Biology PDF Card with floating book */}
            <div
              style={{ '--stagger': 3 } as React.CSSProperties}
              className="p-5 rounded-2xl bg-gradient-to-br from-[#24171f] via-[#2d1d29] to-emerald-950/90 text-white border border-[rgba(232,205,224,0.18)] shadow-lg flex items-center gap-4 animate-sm-stagger sm-card-lift"
            >
              <img
                src="/assets/media/hero_book.jpg"
                alt="সহজ Biology"
                referrerPolicy="no-referrer"
                className="w-20 h-24 rounded-xl object-cover border border-white/15 shrink-0 animate-sm-float shadow-lg"
              />
              <div className="space-y-2 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  FREE STUDY RESOURCE
                </span>
                <h3 className="font-extrabold text-base leading-snug">
                  সহজ Biology — পূর্ণাঙ্গ নোট PDF
                </h3>
                <a
                  href="https://share.google/wAPpABqBAJRxFNtMA"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playSfx('open')}
                  className="sm-btn-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0d0a0e] font-extrabold text-xs transition-all active:scale-[0.98]"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>ফ্রি PDF ডাউনলোড</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses & Banglish Search Section */}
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

        {canAccessCourse ? (
          <>
            {/* Continuous Horizontal 14-Subject Highlight Marquee */}
            <div className="sm-marquee-wrap overflow-hidden rounded-2xl border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/75 dark:bg-[#151016]/75 backdrop-blur-md py-2.5">
              <div className="sm-marquee-track gap-3 px-3">
                {[...subjectList, ...subjectList].map((sub, i) => (
                  <button
                    key={`${sub.key}-mq-${i}`}
                    type="button"
                    onClick={() => handleSubjectClick(sub.key, null, 0)}
                    className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6] transition-colors shrink-0 active:scale-95"
                  >
                    <span
                      className="w-7 h-7 rounded-lg text-white flex items-center justify-center text-xs font-bold shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${sub.g[0]}, ${sub.g[1]})`,
                      }}
                    >
                      {sub.ic}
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

            {/* Unlocked FRPB-27 Header */}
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

            {/* 14-Subject Cards Grid */}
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
                      className="text-left group rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6] overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col animate-sm-stagger sm-card-lift active:scale-[0.985]"
                    >
                      <div
                        className="p-4 text-white flex items-center justify-between"
                        style={{
                          background: `linear-gradient(135deg, ${sub.g[0]}, ${sub.g[1]})`,
                        }}
                      >
                        <div>
                          <span className="text-[10px] font-bold tracking-widest uppercase text-white/75">
                            {sub.en}
                          </span>
                          <h3 className="text-base font-extrabold leading-snug mt-0.5">{sub.bn}</h3>
                        </div>
                        <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-lg font-bold shrink-0 group-hover:scale-110 transition-transform duration-200">
                          {sub.ic}
                        </span>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between text-xs text-[#766671] dark:text-[#a3959f] tabular-nums">
                          <span>{toBanglaDigits(sub.ch.length)}টি অধ্যায়</span>
                          <span>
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
          </>
        ) : (
          /* Locked Showcase Card: Subjects hidden until enrolled */
          <div className="rounded-3xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shadow-xl overflow-hidden grid lg:grid-cols-12 items-center animate-sm-rise">
            <div className="lg:col-span-5 relative aspect-video lg:aspect-auto lg:h-full min-h-[220px] overflow-hidden">
              <img
                src="/assets/media/frpb_thumbnail.jpg"
                alt="FRPB-27 Batch Preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#150f14]/80 via-[#150f14]/25 to-transparent flex items-end p-5">
                <div className="flex items-center gap-2.5 text-white">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/90 text-[#1d0f19] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#d9a7ca]">
                      14 SUBJECTS LOCKED
                    </div>
                    <div className="text-sm font-extrabold">
                      SSC 2027 Final Revision &amp; Practice Batch
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
              <div className="space-y-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                  ENROLLMENT REQUIRED · FRPB-27
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] leading-snug">
                  কোর্সটি এনরোল করার আগে ১৪টি বিষয় ও অধ্যায়ের ক্লাস লুকানো আছে
                </h3>
                <p className="text-xs sm:text-sm text-[#5b4553] dark:text-[#dcd0d8] leading-relaxed">
                  {frpbStatus.blocked
                    ? 'তোমার অ্যাকাউন্টটি ব্লক রয়েছে। বিস্তারিত জানতে সরাসরি মেসেজ সেকশনে যোগাযোগ করো।'
                    : `Physics, Chemistry, Biology, Higher Math, General Math সহ মোট ১৪টি বিষয়ের পরিপূর্ণ রেকর্ডেড ক্লাস ও হ্যান্ডনোট পেতে আজই এনরোল করো। বর্তমান কোর্স ফি: ৳${toBanglaDigits(basePrice || 490)}`}
                </p>
              </div>

              {!frpbStatus.blocked && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) onOpenAuth('কোড দিতে আগে লগইন করো।');
                      else onOpenFrpbEnroll();
                    }}
                    className="sm-btn-sheen inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs sm:text-sm font-extrabold shadow-md shadow-[#90507d]/25 transition-all active:scale-[0.98]"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Access Code দাও</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPayment('bKash')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ecdfe8] dark:bg-[#2a212b] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-[#24171f] dark:text-[#f6f0f4] text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Enroll Now (bKash / Nagad)</span>
                  </button>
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
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Practice, Countdown, Routine & Streak Section */}
      <section id="practice" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
            DAILY STUDY HUB
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
            রুটিন, প্র্যাকটিস ও মক এক্সাম
          </h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-5">
          {/* SSC 2027 Countdown & Today's Class Routine */}
          <div
            style={{ '--stagger': 0 } as React.CSSProperties}
            className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-5 flex flex-col justify-between animate-sm-stagger sm-card-lift"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                  SSC 2027 COUNTDOWN
                </span>
                <Clock className="w-4 h-4 text-[#766671] dark:text-[#a3959f]" />
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: 'Days', val: countdown.days },
                  { label: 'Hours', val: countdown.hours },
                  { label: 'Mins', val: countdown.mins },
                  { label: 'Secs', val: countdown.secs },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)]"
                  >
                    <div className="text-xl font-extrabold font-mono-nums text-[#24171f] dark:text-[#f6f0f4]">
                      {String(item.val).padStart(2, '0')}
                    </div>
                    <div className="text-[11px] text-[#766671] dark:text-[#a3959f]">{item.label}</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#766671] dark:text-[#a3959f]">
                লক্ষ্য: ১৪ মার্চ ২০২৭, সকাল ১০:০০ (ঢাকা)
              </p>

              <div className="p-4 rounded-xl bg-[#ecdfe8]/80 dark:bg-[#2a212b]/80 border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] space-y-1">
                <div className="text-[11px] font-bold text-[#90507d] dark:text-[#d9a7ca]">
                  নির্ধারিত ক্লাস ({todayRoutine[0]} · {ROUTINE.time})
                </div>
                <div className="text-sm font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                  {todayRoutine[1]} — {todayRoutine[2]}
                </div>
                <div className="text-xs text-[#5b4553] dark:text-[#dcd0d8]">
                  শিক্ষক: {todayRoutine[3]}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx('open');
                onOpenRoutine();
              }}
              className="w-full py-2.5 rounded-xl bg-[#24171f] dark:bg-[#f6f0f4] text-white dark:text-[#1d0f19] text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-all active:scale-[0.98]"
            >
              <Calendar className="w-4 h-4" />
              <span>পূর্ণাঙ্গ রুটিন দেখো ও ডাউনলোড করো</span>
            </button>
          </div>

          {/* 7-Day Study Streak with SVG Completion Ring */}
          <div
            style={{ '--stagger': 1 } as React.CSSProperties}
            className="p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-5 flex flex-col justify-between animate-sm-stagger sm-card-lift"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    STUDY STREAK
                  </span>
                  <h3 className="text-lg font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-0.5 tabular-nums">
                    {toBanglaDigits(streakCount)} দিনের ধারাবাহিকতা
                  </h3>
                </div>
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      className="text-amber-100 dark:text-amber-950/70"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 18}
                      strokeDashoffset={2 * Math.PI * 18 * (1 - Math.min(streakCount, 7) / 7)}
                      className="text-amber-500 transition-all duration-700 ease-out"
                    />
                  </svg>
                  <Flame className="w-5 h-5 text-amber-500 absolute" />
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
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                          : isToday
                            ? 'border-[#90507d] dark:border-[#d5a3c6] bg-[#ecdfe8]/70 dark:bg-[#2a212b]/80 text-[#24171f] dark:text-[#f6f0f4]'
                            : 'border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] bg-[#f4eef2] dark:bg-[#0d0a0e] text-[#766671] dark:text-[#a3959f]'
                      }`}
                    >
                      <div className="text-[10px] font-mono-nums">{iso.slice(8)}</div>
                      <div className="mt-1 flex justify-center">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 animate-sm-pop" />
                        ) : (
                          <Circle className="w-4 h-4 opacity-40" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-[#766671] dark:text-[#a3959f] leading-relaxed">
                প্রতিদিন পড়া শেষে চেক-ইন করো। তোমার স্ট্রিক সরাসরি Supabase লাইভ স্টোরে সেভ থাকে।
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleTodayStudy}
              className={`w-full py-2.5 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
                studyMap[todayIso]
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'sm-btn-sheen bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
              }`}
            >
              {studyMap[todayIso] ? 'আজকের স্টাডি সম্পন্ন ✓' : 'আজকের পড়া সম্পন্ন মার্ক করো'}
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
                <GraduationCap className="w-4 h-4 text-[#766671] dark:text-[#a3959f]" />
              </div>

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
            </div>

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
          </div>
        </div>
      </section>

      {/* Payment & Store Section */}
      <section id="store" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Course Payment Cards */}
          <div className="lg:col-span-6 p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-5 sm-card-lift">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#90507d] dark:text-[#d9a7ca]">
                  COURSE ENROLLMENT PAYMENT
                </p>
                <h3 className="text-xl font-extrabold text-[#24171f] dark:text-[#f6f0f4] mt-1">
                  bKash বা Nagad-এ কোর্স ফি জমা দাও
                </h3>
                <p className="text-xs text-[#766671] dark:text-[#a3959f] mt-1">
                  বর্তমান কোর্স ফি: ৳{toBanglaDigits(basePrice || 490)} · Send Money করে TrxID দাও
                </p>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] hover:underline shrink-0"
                >
                  My Payments ({toBanglaDigits(payments.length)})
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => onOpenPayment('bKash')}
                className="p-4 rounded-xl border border-pink-200 dark:border-pink-900/60 bg-pink-50/50 dark:bg-pink-950/20 hover:border-pink-400 text-left flex items-center gap-3.5 transition-all sm-card-lift active:scale-[0.98]"
              >
                <img
                  src="/assets/media/bkash.png"
                  alt="bKash"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-contain bg-white p-1 border border-[rgba(90,40,75,0.14)] shrink-0"
                />
                <div>
                  <div className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] text-sm">
                    bKash Send Money
                  </div>
                  <div className="text-xs font-mono-nums text-[#5b4553] dark:text-[#dcd0d8]">
                    01874245385
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenPayment('Nagad')}
                className="p-4 rounded-xl border border-orange-200 dark:border-orange-900/60 bg-orange-50/50 dark:bg-orange-950/20 hover:border-orange-400 text-left flex items-center gap-3.5 transition-all sm-card-lift active:scale-[0.98]"
              >
                <img
                  src="/assets/media/nagad.png"
                  alt="Nagad"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-contain bg-white p-1 border border-[rgba(90,40,75,0.14)] shrink-0"
                />
                <div>
                  <div className="font-extrabold text-[#24171f] dark:text-[#f6f0f4] text-sm">
                    Nagad Send Money
                  </div>
                  <div className="text-xs font-mono-nums text-[#5b4553] dark:text-[#dcd0d8]">
                    01962538556
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* SSC 2027 Compact Book Bundle Store */}
          <div className="lg:col-span-6 p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] flex flex-col sm:flex-row items-center gap-5 group sm-card-lift">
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
            </div>
          </div>
        </div>
      </section>

      {/* Direct Messages to Sir & Student Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Direct Message to Sir */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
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

          {/* Student Reviews */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-4">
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
        </div>
      </section>

      {/* Teachers Panel (Continuous Right-to-Left Marquee) */}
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
                className="group w-56 sm:w-64 shrink-0 p-4 rounded-2xl bg-white/90 dark:bg-[#151016]/85 backdrop-blur-md border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] text-center space-y-3 sm-card-lift"
              >
                <div className="w-24 h-24 rounded-2xl overflow-hidden mx-auto border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)]">
                  <img
                    src={t.img}
                    alt={t.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-[#24171f] dark:text-[#f6f0f4]">{t.name}</h3>
                  <p className="text-xs text-[#766671] dark:text-[#a3959f] mt-0.5">{t.role}</p>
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
    </div>
  );
}
