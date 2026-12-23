import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { X, Megaphone } from 'lucide-react';
import {
  supabase,
  mapSupabaseUser,
  fetchSiteNotice,
  fetchSitePrice,
  fetchSiteClasses,
  fetchFrpbStatus,
  registerDevice,
  releaseDevice,
  trackActivity,
  readLocalLiveData,
  syncUserLiveData,
  pushUserLiveData,
  fetchMyPayments,
  fetchApprovedReviews,
  fetchMyMessages,
  EMPTY_LIVE_DATA,
  type AppUser,
  type UserLiveData,
  type UserProfileData,
  type FrpbStatus,
  type SiteClassRow,
  type StudentPayment,
  type StudentReview,
  type StudentMessage,
} from './lib/supabase';
import {
  mergeSubjectsWithSiteClasses,
  getBaseSubjects,
  parseChapterExam,
  generateRandomMockQuiz,
  type MockQuestion,
} from './data/courses';
import { getSfxEnabled, setSfxEnabled, playSfx } from './lib/sound';
import { Navbar, MobileBottomNav, type ActiveRoute, type PortalPanel } from './components/Navbar';
import {
  ToastContainer,
  ConfirmPromptModal,
  PolicyModal,
  DemoNotFoundModal,
  AppNoticeModal,
  AppDownloadModal,
  type ToastItem,
  type ToastTone,
  type DialogRequest,
  type PolicyKey,
} from './components/UiPrimitives';
import {
  AuthModal,
  ProfileGateModal,
  PasswordResetModal,
  DeviceLimitModal,
} from './components/AuthModal';
import { SignUpModal } from './components/SignUpModal';
import { CoursePlayerModal } from './components/CoursePlayerModal';
import {
  RoutineModal,
  TimedExamModal,
  FrpbEnrollModal,
  PaymentModal,
  ProfileDashboardModal,
} from './components/RoutineExamModals';
import { StudentPortal } from './components/StudentPortal';
import { AdminPanel } from './components/AdminPanel';
import { StudyAssistant } from './components/StudyAssistant';

function getDhakaTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => {
    if (typeof window === 'undefined') return 'student';
    return window.location.hash === '#admin' || window.location.pathname === '/admin'
      ? 'admin'
      : 'student';
  });
  const [activePanel, setActivePanel] = useState<PortalPanel>('home');

  // Theme & SFX
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });
  const [sfxOn, setSfxOn] = useState<boolean>(() => getSfxEnabled());

  // Notifications & Dialogs
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);
  const [dialogRequest, setDialogRequest] = useState<DialogRequest | null>(null);
  const [policyModal, setPolicyModal] = useState<PolicyKey>(null);

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Auth & User Live Data
  const [user, setUser] = useState<AppUser | null>(null);
  const [liveData, setLiveData] = useState<UserLiveData>(EMPTY_LIVE_DATA);
  const [syncState, setSyncState] = useState<'synced' | 'syncing' | 'error'>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [frpbStatus, setFrpbStatus] = useState<FrpbStatus>({
    enrolled: false,
    blocked: false,
    open: true,
  });

  // Site-wide Live Data from Supabase
  const [siteNotice, setSiteNotice] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [basePrice, setBasePrice] = useState<number | null>(null);
  const [dynamicClasses, setDynamicClasses] = useState<SiteClassRow[]>([]);
  const [payments, setPayments] = useState<StudentPayment[]>([]);
  const [reviews, setReviews] = useState<StudentReview[]>([]);
  const [reviewsRequireAuth, setReviewsRequireAuth] = useState(false);
  const [messages, setMessages] = useState<StudentMessage[]>([]);

  // Modals State
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signUpModalOpen, setSignUpModalOpen] = useState(false);
  const [authPromptMsg, setAuthPromptMsg] = useState<string | undefined>(undefined);
  const [passwordResetOpen, setPasswordResetOpen] = useState(false);
  const [deviceLimitReason, setDeviceLimitReason] = useState<string | null>(null);
  const [profileGateOpen, setProfileGateOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);

  const [coursePlayer, setCoursePlayer] = useState<{
    subjectKey: string;
    chapterIdx: number | null;
    videoIdx: number;
  } | null>(null);

  const [routineOpen, setRoutineOpen] = useState(false);
  const [examModal, setExamModal] = useState<{
    title: string;
    questions: MockQuestion[];
  } | null>(null);
  const [frpbModalOpen, setFrpbModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'bKash' | 'Nagad' | null>(null);
  const [pendingPaymentMethod, setPendingPaymentMethod] = useState<'bKash' | 'Nagad' | null>(null);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [appNoticeOpen, setAppNoticeOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  // Resume pending payment modal automatically after user completes login & profile gate
  useEffect(() => {
    if (user && pendingPaymentMethod && !authModalOpen && !profileGateOpen) {
      setPaymentMethod(pendingPaymentMethod);
      setPendingPaymentMethod(null);
    }
  }, [user, pendingPaymentMethod, authModalOpen, profileGateOpen]);

  const subjects = useMemo(
    () =>
      dynamicClasses.length > 0
        ? mergeSubjectsWithSiteClasses(dynamicClasses)
        : getBaseSubjects(),
    [dynamicClasses],
  );

  const totalChaptersCount = useMemo(
    () => Object.values(subjects).reduce((sum, s) => sum + s.ch.length, 0),
    [subjects],
  );

  const canAccessCourse = Boolean(user && frpbStatus.enrolled && !frpbStatus.blocked);

  useEffect(() => {
    if (!canAccessCourse) {
      setCoursePlayer(null);
      setRoutineOpen(false);
      setExamModal(null);
    }
  }, [canAccessCourse]);

  // Public site loaders
  const refreshSitePublicData = useCallback(async () => {
    const [nt, pr, cls, rv] = await Promise.all([
      fetchSiteNotice(),
      fetchSitePrice(),
      fetchSiteClasses(),
      fetchApprovedReviews(),
    ]);
    setSiteNotice(nt);
    setBasePrice(pr);
    setDynamicClasses(cls);
    setReviews(rv.reviews);
    setReviewsRequireAuth(!!rv.requiresAuth);
  }, []);

  const refreshStudentCollections = useCallback(async (uid: string) => {
    const [st, pays, msgs, rv] = await Promise.all([
      fetchFrpbStatus(),
      fetchMyPayments(uid),
      fetchMyMessages(),
      fetchApprovedReviews(),
    ]);
    setFrpbStatus(st);
    setPayments(pays);
    setMessages(msgs);
    setReviews(rv.reviews);
    setReviewsRequireAuth(!!rv.requiresAuth);
  }, []);

  const performLiveSync = useCallback(
    async (uid: string, currentLocal?: UserLiveData) => {
      setSyncState('syncing');
      const localSnap = currentLocal || readLocalLiveData(uid);
      const res = await syncUserLiveData(uid, localSnap);
      setLiveData(res.data);
      setSyncState(res.synced ? 'synced' : 'error');
      setSyncError(res.synced ? null : res.error || null);

      const completed = Object.values(res.data['sm-vp2'] || {}).filter((v) => v === 1).length;
      const pct = totalChaptersCount ? Math.round((completed / totalChaptersCount) * 100) : 0;
      void trackActivity(pct);
    },
    [totalChaptersCount],
  );

  // Initial Public Fetch
  useEffect(() => {
    void refreshSitePublicData();
  }, [refreshSitePublicData]);

  // Auth Listener & Device Check
  const registeredUserRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const handleSessionUser = async (rawUser: ReturnType<typeof mapSupabaseUser>) => {
      if (!mounted) return;
      setUser(rawUser);

      if (!rawUser) {
        registeredUserRef.current = null;
        setLiveData(EMPTY_LIVE_DATA);
        setPayments([]);
        setMessages([]);
        setFrpbStatus((prev) => ({ ...prev, enrolled: false, blocked: false }));
        setProfileGateOpen(false);
        return;
      }

      // Check device cap once per user session
      if (registeredUserRef.current !== rawUser.id) {
        registeredUserRef.current = rawUser.id;
        const devRes = await registerDevice();
        if (!devRes.ok) {
          setDeviceLimitReason(
            devRes.reason ||
              'এই অ্যাকাউন্টটি ইতিমধ্যে সর্বোচ্চ সংখ্যক ডিভাইসে ব্যবহৃত হচ্ছে। অন্য ডিভাইস থেকে লগআউট করো।',
          );
          await supabase.auth.signOut();
          return;
        }
      }

      const localData = readLocalLiveData(rawUser.id);
      setLiveData(localData);
      await Promise.all([
        performLiveSync(rawUser.id, localData),
        refreshStudentCollections(rawUser.id),
      ]);
    };

    void supabase.auth.getSession().then(({ data }) => {
      void handleSessionUser(mapSupabaseUser(data.session?.user ?? null));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordResetOpen(true);
      }
      void handleSessionUser(mapSupabaseUser(session?.user ?? null));
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [performLiveSync, refreshStudentCollections]);

  // Show Profile Gate if user has no name & class in synced live store
  useEffect(() => {
    if (!user) {
      setProfileGateOpen(false);
      return;
    }
    const prof = liveData['sm-prof'] || {};
    if (syncState !== 'syncing' && (!prof.nm || !prof.cls)) {
      // Wait briefly for initial cloud sync before prompting
      const timer = setTimeout(() => {
        const latestProf = liveData['sm-prof'] || {};
        if (!latestProf.nm || !latestProf.cls) {
          setProfileGateOpen(true);
        }
      }, 900);
      return () => clearTimeout(timer);
    } else {
      setProfileGateOpen(false);
    }
  }, [user, liveData, syncState]);

  // Realtime User Live Store Subscription (progress, payments, messages)
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`sm-user-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'progress',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void performLiveSync(user.id);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'payments',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void refreshStudentCollections(user.id);
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void refreshStudentCollections(user.id);
        },
      )
      .subscribe();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void performLiveSync(user.id);
      }
    }, 30000);

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [user, performLiveSync, refreshStudentCollections]);

  // Live Store updater with instant local write + Supabase push
  const handleUpdateLiveData = useCallback(
    (updater: (prev: UserLiveData) => UserLiveData) => {
      setLiveData((prev) => {
        const next = updater(prev);
        if (user) {
          setSyncState('syncing');
          void pushUserLiveData(user.id, next).then((res) => {
            setSyncState(res.ok ? 'synced' : 'error');
            setSyncError(res.ok ? null : res.error || null);
          });
          const completed = Object.values(next['sm-vp2'] || {}).filter((v) => v === 1).length;
          const pct = totalChaptersCount ? Math.round((completed / totalChaptersCount) * 100) : 0;
          void trackActivity(pct);
        }
        return next;
      });
    },
    [user, totalChaptersCount],
  );

  const handleToggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    playSfx('theme');
    if (next) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem('sm', 'dark');
      } catch {
        // ignore
      }
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('sm', 'light');
      } catch {
        // ignore
      }
    }
  };

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setSfxEnabled(next);
    if (next) playSfx('tap');
  };

  const handleNavigateRoute = (target: ActiveRoute, sectionId?: string) => {
    playSfx('tap');
    setRoute(target);
    if (typeof window !== 'undefined') {
      window.location.hash = target === 'admin' ? '#admin' : '';
    }
    if (target === 'student' && sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSelectPanel = (panel: PortalPanel) => {
    playSfx(panel === 'home' ? 'tap' : 'open');
    setRoute('student');
    setActivePanel(panel);
    if (typeof window !== 'undefined') {
      window.location.hash = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSaveProfileGate = (name: string, cls: string) => {
    handleUpdateLiveData((prev) => ({
      ...prev,
      'sm-prof': {
        ...prev['sm-prof'],
        nm: name,
        cls,
      },
    }));
    setProfileGateOpen(false);
    playSfx('win');
    showToast('প্রোফাইল সেভ হয়েছে!', 'success');
  };

  const handleSaveDashboardProfile = (prof: UserProfileData) => {
    handleUpdateLiveData((prev) => ({
      ...prev,
      'sm-prof': prof,
    }));
    playSfx('win');
    showToast('প্রোফাইল আপডেট হয়েছে!', 'success');
  };

  const handleLogout = async () => {
    setDashboardOpen(false);
    await releaseDevice();
    await supabase.auth.signOut();
    playSfx('close');
    showToast('সফলভাবে লগআউট হয়েছে।', 'info');
  };

  const activeSubject = coursePlayer ? subjects[coursePlayer.subjectKey] || null : null;

  return (
    <div className="min-h-screen w-full overflow-x-clip text-[#24171f] dark:text-[#f6f0f4] transition-colors">
      {/* Top Site Notice Banner */}
      {siteNotice && !noticeDismissed && (
        <div className="w-full bg-gradient-to-r from-[#6b3f62] via-[#90507d] to-[#6b3f62] text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-2 border-b border-white/10">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                playSfx('open');
                setAppNoticeOpen(true);
              }}
              className="flex items-center gap-2 min-w-0 text-left hover:opacity-90 transition-opacity"
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span className="truncate">{siteNotice}</span>
            </button>
            <button
              type="button"
              onClick={() => setNoticeDismissed(true)}
              className="p-1 rounded-md hover:bg-white/15 shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Navigation Bar */}
      <Navbar
        route={route}
        activePanel={activePanel}
        onNavigateRoute={handleNavigateRoute}
        onSelectPanel={handleSelectPanel}
        user={user}
        profileName={liveData['sm-prof']?.nm}
        avatarUrl={liveData['sm-prof']?.photo}
        siteNotice={siteNotice}
        dynamicClassesCount={dynamicClasses.length}
        messages={messages}
        onOpenNotice={() => {
          playSfx('open');
          setAppNoticeOpen(true);
        }}
        onOpenAuth={() => {
          playSfx('open');
          setPendingPaymentMethod(null);
          setSignUpModalOpen(false);
          setAuthPromptMsg(undefined);
          setAuthModalOpen(true);
        }}
        onOpenSignUp={() => {
          playSfx('open');
          setPendingPaymentMethod(null);
          setAuthModalOpen(false);
          setSignUpModalOpen(true);
        }}
        onOpenDashboard={() => {
          playSfx('open');
          setDashboardOpen(true);
        }}
      />

      {/* Main Content */}
      <main className={`w-full min-w-0 ${route === 'student' ? 'pb-20 lg:pb-0' : ''}`}>
        {route === 'admin' ? (
          <AdminPanel
            onToast={showToast}
            onRequestDialog={(req) => setDialogRequest(req)}
            onSiteDataUpdated={() => {
              void refreshSitePublicData();
              if (user) void refreshStudentCollections(user.id);
            }}
          />
        ) : (
          <StudentPortal
            activePanel={activePanel}
            onSelectPanel={handleSelectPanel}
            user={user}
            subjects={subjects}
            liveData={liveData}
            frpbStatus={frpbStatus}
            basePrice={basePrice}
            payments={payments}
            reviews={reviews}
            reviewsRequireAuth={reviewsRequireAuth}
            messages={messages}
            syncState={syncState}
            darkMode={darkMode}
            sfxOn={sfxOn}
            onToggleTheme={handleToggleTheme}
            onToggleSfx={handleToggleSfx}
            onSyncNow={() => user && void performLiveSync(user.id)}
            onUpdateLiveData={handleUpdateLiveData}
            onOpenAuth={(msg) => {
              playSfx('open');
              setPendingPaymentMethod(null);
              setAuthPromptMsg(msg);
              setAuthModalOpen(true);
            }}
            onOpenCourse={(subjectKey, chapterIdx, videoIdx = 0) => {
              if (!canAccessCourse) {
                if (!user) {
                  setPendingPaymentMethod(null);
                  setAuthPromptMsg('ক্লাস দেখতে আগে লগইন এবং FRPB-27 ব্যাচে এনরোল করো।');
                  setAuthModalOpen(true);
                } else {
                  setFrpbModalOpen(true);
                }
                return;
              }
              setCoursePlayer({ subjectKey, chapterIdx, videoIdx });
            }}
            onOpenRoutine={() => {
              if (!canAccessCourse) {
                if (!user) {
                  setAuthPromptMsg('ক্লাস রুটিন দেখতে আগে লগইন ও এনরোল করো।');
                  setAuthModalOpen(true);
                } else {
                  setFrpbModalOpen(true);
                }
                return;
              }
              setRoutineOpen(true);
            }}
            onOpenExam={(title, questions) => {
              if (!canAccessCourse) {
                if (!user) {
                  setAuthPromptMsg('মক এক্সাম দিতে আগে লগইন ও এনরোল করো।');
                  setAuthModalOpen(true);
                } else {
                  setFrpbModalOpen(true);
                }
                return;
              }
              setExamModal({ title, questions });
            }}
            onOpenFrpbEnroll={() => {
              if (!user) {
                playSfx('lock');
                setPendingPaymentMethod(null);
                setAuthPromptMsg('অ্যাক্সেস কোড দিতে হলে আগে লগইন করো।');
                setAuthModalOpen(true);
                return;
              }
              playSfx('open');
              setFrpbModalOpen(true);
            }}
            onOpenPayment={(method) => {
              if (!user) {
                playSfx('lock');
                setPendingPaymentMethod(method);
                setAuthPromptMsg(`${method} দিয়ে এনরোল করতে আগে লগইন করো — লগইন শেষেই পেমেন্ট ফর্ম খুলে যাবে।`);
                setAuthModalOpen(true);
                return;
              }
              playSfx('open');
              setPaymentMethod(method);
            }}
            onOpenDashboard={() => {
              playSfx('open');
              setDashboardOpen(true);
            }}
            onOpenPolicy={(p) => {
              playSfx('open');
              setPolicyModal(p);
            }}
            onRefreshReviews={() => void refreshSitePublicData()}
            onRefreshMessages={() => user && void refreshStudentCollections(user.id)}
            onOpenAdmin={() => handleNavigateRoute('admin')}
            onOpenDemoNotFound={() => setDemoModalOpen(true)}
            onOpenNotice={() => {
              playSfx('open');
              setAppNoticeOpen(true);
            }}
            onOpenDownload={() => {
              playSfx('open');
              setDownloadModalOpen(true);
            }}
            onToast={showToast}
          />
        )}
      </main>

      {/* Modals & Overlays */}
      <AuthModal
        open={authModalOpen}
        promptMessage={authPromptMsg}
        onClose={() => setAuthModalOpen(false)}
        onSwitchToSignUp={() => {
          setAuthModalOpen(false);
          setSignUpModalOpen(true);
        }}
        onToast={showToast}
      />

      <SignUpModal
        open={signUpModalOpen}
        onClose={() => setSignUpModalOpen(false)}
        onSwitchToLogin={() => {
          setSignUpModalOpen(false);
          setAuthPromptMsg(undefined);
          setAuthModalOpen(true);
        }}
        onToast={showToast}
      />

      <ProfileGateModal
        open={profileGateOpen}
        initialName={liveData['sm-prof']?.nm || user?.name}
        initialClass={liveData['sm-prof']?.cls}
        onSave={handleSaveProfileGate}
      />

      <PasswordResetModal
        open={passwordResetOpen}
        onClose={() => setPasswordResetOpen(false)}
        onToast={showToast}
      />

      <DeviceLimitModal
        reason={deviceLimitReason}
        onClose={() => setDeviceLimitReason(null)}
      />

      <CoursePlayerModal
        subject={canAccessCourse ? activeSubject : null}
        initialChapterIndex={coursePlayer?.chapterIdx ?? null}
        initialVideoIndex={coursePlayer?.videoIdx ?? 0}
        user={user}
        liveData={liveData}
        onClose={() => setCoursePlayer(null)}
        onUpdateLiveData={handleUpdateLiveData}
        onLaunchExam={(chTitle) => {
          if (!canAccessCourse) return;
          const qs = parseChapterExam(chTitle) || generateRandomMockQuiz();
          setExamModal({ title: `${chTitle} — Exam`, questions: qs });
        }}
        onRequireLogin={(msg) => {
          setAuthPromptMsg(msg);
          setAuthModalOpen(true);
        }}
      />

      <RoutineModal
        open={canAccessCourse && routineOpen}
        todayIso={getDhakaTodayIso()}
        onClose={() => setRoutineOpen(false)}
        onToast={showToast}
      />

      <TimedExamModal
        open={canAccessCourse && !!examModal}
        title={examModal?.title || 'Mock Exam'}
        questions={examModal?.questions || []}
        onClose={() => setExamModal(null)}
        onRecordExam={(attempt) => {
          handleUpdateLiveData((prev) => ({
            ...prev,
            'sm-exams': [...(prev['sm-exams'] || []), attempt].slice(-30),
          }));
        }}
      />

      <FrpbEnrollModal
        open={Boolean(user && frpbModalOpen)}
        isOpenForEnrollment={frpbStatus.open}
        onClose={() => setFrpbModalOpen(false)}
        onEnrolled={() => user && void refreshStudentCollections(user.id)}
        onGoToPayment={() => {
          if (!user) {
            setPendingPaymentMethod('bKash');
            setAuthPromptMsg('এনরোল করতে আগে লগইন করো।');
            setAuthModalOpen(true);
            return;
          }
          setPaymentMethod('bKash');
        }}
        onToast={showToast}
      />

      <PaymentModal
        method={paymentMethod}
        user={user}
        basePrice={basePrice}
        onChangeMethod={(m) => setPaymentMethod(m)}
        onRequireLogin={(m) => {
          setPendingPaymentMethod(m);
          setPaymentMethod(null);
          setAuthPromptMsg(`${m} পেমেন্ট জমা দিতে আগে লগইন করো — লগইন শেষেই পেমেন্ট ফর্ম ফিরে আসবে।`);
          setAuthModalOpen(true);
        }}
        onClose={() => setPaymentMethod(null)}
        onSubmitted={() => user && void refreshStudentCollections(user.id)}
        onToast={showToast}
      />

      <ProfileDashboardModal
        open={dashboardOpen}
        user={user}
        liveData={liveData}
        payments={payments}
        syncState={syncState}
        syncError={syncError}
        frpbEnrolled={frpbStatus.enrolled}
        onClose={() => setDashboardOpen(false)}
        onSaveProfile={handleSaveDashboardProfile}
        onSyncNow={() => user && void performLiveSync(user.id)}
        onLogout={() => void handleLogout()}
      />

      <PolicyModal policy={policyModal} onClose={() => setPolicyModal(null)} />

      <DemoNotFoundModal
        open={demoModalOpen}
        user={user}
        frpbOpen={frpbStatus.open}
        onClose={() => setDemoModalOpen(false)}
        onOpenEnroll={() => {
          if (!user) {
            setAuthPromptMsg('অ্যাক্সেস কোড দিতে হলে আগে লগইন করো।');
            setAuthModalOpen(true);
            return;
          }
          setFrpbModalOpen(true);
        }}
        onOpenPayment={() => {
          if (!user) {
            setPendingPaymentMethod('bKash');
            setAuthPromptMsg('কোর্সে এনরোল করতে আগে লগইন করো — লগইন শেষেই পেমেন্ট ফর্ম খুলে যাবে।');
            setAuthModalOpen(true);
            return;
          }
          setPaymentMethod('bKash');
        }}
        onOpenAuth={(msg) => {
          setPendingPaymentMethod(null);
          setAuthPromptMsg(msg);
          setAuthModalOpen(true);
        }}
      />

      <AppNoticeModal
        open={appNoticeOpen}
        noticeText={siteNotice}
        basePrice={basePrice}
        onClose={() => setAppNoticeOpen(false)}
        onOpenPayment={() => {
          if (!user) {
            setPendingPaymentMethod('bKash');
            setAuthPromptMsg('কোর্সে এনরোল করতে আগে লগইন করো — লগইন শেষেই পেমেন্ট ফর্ম খুলে যাবে।');
            setAuthModalOpen(true);
            return;
          }
          setPaymentMethod('bKash');
        }}
        onGoToStore={() => handleSelectPanel('store')}
        onOpenDownload={() => {
          playSfx('open');
          setDownloadModalOpen(true);
        }}
      />

      <AppDownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        onToast={showToast}
      />

      <ConfirmPromptModal
        request={dialogRequest}
        onClose={() => setDialogRequest(null)}
      />

      {route === 'student' && (
        <StudyAssistant studentName={liveData['sm-prof']?.nm || user?.name} />
      )}

      {route === 'student' && (
        <MobileBottomNav
          activePanel={activePanel}
          onSelectPanel={handleSelectPanel}
          isLoggedIn={Boolean(user)}
          onOpenAccount={() => {
            playSfx('open');
            if (user) {
              setDashboardOpen(true);
            } else {
              setPendingPaymentMethod(null);
              setAuthPromptMsg(undefined);
              setAuthModalOpen(true);
            }
          }}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
