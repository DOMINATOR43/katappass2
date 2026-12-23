import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  X,
  Home,
  BookOpen,
  Calendar,
  GraduationCap,
  ShoppingBag,
  MessageSquare,
  Bell,
  Megaphone,
  Video,
  User,
} from 'lucide-react';
import type { AppUser, StudentMessage } from '../lib/supabase';

export type ActiveRoute = 'student' | 'admin';
export type PortalPanel = 'home' | 'courses' | 'routine' | 'practice' | 'store' | 'messages';

interface NavbarProps {
  route: ActiveRoute;
  activePanel: PortalPanel;
  onNavigateRoute: (route: ActiveRoute, sectionId?: string) => void;
  onSelectPanel: (panel: PortalPanel) => void;
  user: AppUser | null;
  profileName?: string;
  avatarUrl?: string;
  siteNotice?: string | null;
  dynamicClassesCount?: number;
  messages?: StudentMessage[];
  onOpenAuth: () => void;
  onOpenSignUp?: () => void;
  onOpenDashboard: () => void;
  onOpenNotice?: () => void;
}

const MENU_PANEL_ITEMS: Array<{
  id: Exclude<PortalPanel, 'home'>;
  label: string;
  bnLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'courses', label: 'Courses', bnLabel: 'কোর্স ও ক্লাস', icon: BookOpen },
  { id: 'routine', label: 'Routine', bnLabel: 'ক্লাস রুটিন', icon: Calendar },
  { id: 'practice', label: 'Practice & Exam', bnLabel: 'প্র্যাকটিস ও এক্সাম', icon: GraduationCap },
  { id: 'store', label: 'Book Store', bnLabel: 'বুক স্টোর', icon: ShoppingBag },
  { id: 'messages', label: 'Message Sir', bnLabel: 'স্যারকে মেসেজ', icon: MessageSquare },
];

const NOTIF_SEEN_KEY = 'sm-notif-seen-sig';

export function Navbar({
  route,
  activePanel,
  onNavigateRoute,
  onSelectPanel,
  user,
  profileName,
  avatarUrl,
  siteNotice,
  dynamicClassesCount = 0,
  messages = [],
  onOpenAuth,
  onOpenSignUp,
  onOpenDashboard,
  onOpenNotice,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const repliedMessages = messages.filter((m) => Boolean(m.reply && m.reply.trim()));
  const notifSignature = `${siteNotice || ''}|${dynamicClassesCount}|${repliedMessages.length}`;

  const [seenSig, setSeenSig] = useState<string>(() => {
    try {
      return localStorage.getItem(NOTIF_SEEN_KEY) || '';
    } catch {
      return '';
    }
  });

  const notifCount =
    (siteNotice ? 1 : 0) + (dynamicClassesCount > 0 ? 1 : 0) + repliedMessages.length;
  const hasUnread = notifCount > 0 && seenSig !== notifSignature;

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const toggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      setMobileOpen(false);
      setSeenSig(notifSignature);
      try {
        localStorage.setItem(NOTIF_SEEN_KEY, notifSignature);
      } catch {
        // ignore
      }
    }
  };

  const displayName = (profileName || user?.name || '').trim().split(/\s+/)[0] || 'Account';

  const handlePanelClick = (panel: PortalPanel) => {
    setMobileOpen(false);
    setNotifOpen(false);
    onSelectPanel(panel);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/88 dark:bg-[#151016]/88 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handlePanelClick('home')}
          className="flex items-center gap-2 sm:gap-2.5 text-left whitespace-nowrap shrink-0 group min-w-0"
        >
          <img
            src="/assets/media/favicon.png"
            alt="Samiul Methods"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shrink-0"
          />
          <span className="font-extrabold tracking-tight text-[12px] min-[420px]:text-sm sm:text-lg text-[#24171f] dark:text-[#f6f0f4] group-hover:text-[#90507d] dark:group-hover:text-[#d9a7ca] transition-colors truncate">
            SAMIUL METHODS
          </span>
        </button>

        {/* Zone 2: Home Link + Separate Segment for Hidden Panels */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-3 min-w-0"
        >
          <button
            type="button"
            onClick={() => handlePanelClick('home')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              route === 'student' && activePanel === 'home'
                ? 'bg-[#24171f] dark:bg-[#f6f0f4] text-white dark:text-[#1d0f19]'
                : 'text-[#5b4553] dark:text-[#dcd0d8] hover:text-[#90507d] dark:hover:text-[#d9a7ca]'
            }`}
          >
            Home
          </button>

          {/* Separate Menu Segment for Hidden Sections */}
          <div
            role="group"
            aria-label="Study & Store Panels"
            className="flex items-center gap-1 p-1 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)]"
          >
            {MENU_PANEL_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = route === 'student' && activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePanelClick(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] shadow-sm'
                      : 'text-[#5b4553] dark:text-[#dcd0d8] hover:bg-white/80 dark:hover:bg-[#2a212b]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {route === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateRoute('student', 'hero');
              }}
              className="whitespace-nowrap shrink-0 text-xs font-bold text-[#90507d] dark:text-[#d9a7ca] hover:underline transition-colors"
            >
              ← Student Site
            </button>
          )}
        </nav>

        {/* Zone 3: Notification Bell + Primary Account Action + Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {route === 'student' && (
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={toggleNotif}
                aria-label="Notifications"
                className="relative p-2 rounded-xl text-[#24171f] dark:text-[#f6f0f4] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors shrink-0"
              >
                <Bell className="w-4 h-4" />
                {hasUnread && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#151016]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[min(90vw,320px)] rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] shadow-2xl p-3 space-y-2 z-50 animate-sm-pop">
                  <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[rgba(90,40,75,0.12)] dark:border-[rgba(232,205,224,0.12)]">
                    <span className="text-xs font-extrabold text-[#24171f] dark:text-[#f6f0f4]">
                      নোটিফিকেশন
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-bold text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4]"
                    >
                      বন্ধ
                    </button>
                  </div>

                  {notifCount === 0 ? (
                    <p className="text-xs text-[#766671] dark:text-[#a3959f] text-center py-4">
                      নতুন কোনো আপডেট নেই।
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto">
                      {siteNotice && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onOpenNotice?.();
                          }}
                          className="w-full text-left p-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/80 hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors flex items-start gap-2.5"
                        >
                          <Megaphone className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-[#90507d] dark:text-[#d9a7ca]">
                              অ্যাডমিন নোটিশ
                            </div>
                            <p className="text-xs text-[#24171f] dark:text-[#f6f0f4] line-clamp-2 break-words">
                              {siteNotice}
                            </p>
                          </div>
                        </button>
                      )}

                      {dynamicClassesCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handlePanelClick('courses')}
                          className="w-full text-left p-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/80 hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors flex items-start gap-2.5"
                        >
                          <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                              লাইভ ক্লাস আপডেট
                            </div>
                            <p className="text-xs text-[#24171f] dark:text-[#f6f0f4]">
                              {dynamicClassesCount}টি নতুন যুক্ত ক্লাস কোর্সে available আছে।
                            </p>
                          </div>
                        </button>
                      )}

                      {repliedMessages.slice(0, 3).map((m) => (
                        <button
                          key={String(m.id)}
                          type="button"
                          onClick={() => handlePanelClick('messages')}
                          className="w-full text-left p-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/80 hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] transition-colors flex items-start gap-2.5"
                        >
                          <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                              স্যারের রিপ্লাই
                            </div>
                            <p className="text-xs text-[#24171f] dark:text-[#f6f0f4] line-clamp-2 break-words">
                              {m.reply}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {user ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 max-w-[100px] min-[400px]:max-w-[130px] sm:max-w-none rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity whitespace-nowrap shadow-sm shadow-[#90507d]/20"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white/20 dark:bg-[#151016]/25 text-white dark:text-[#1d0f19] flex items-center justify-center text-[11px] font-bold shrink-0">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="truncate">{displayName}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.2)] bg-white/90 dark:bg-[#2a212b]/80 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#3a2535] text-[11px] sm:text-sm font-bold transition-colors whitespace-nowrap"
              >
                Login
              </button>
              <button
                type="button"
                onClick={onOpenSignUp || onOpenAuth}
                className="sm-btn-sheen px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-[11px] sm:text-sm font-bold hover:opacity-95 transition-opacity whitespace-nowrap shadow-sm shadow-[#90507d]/20"
              >
                Sign Up
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-xs font-bold text-[#24171f] dark:text-[#f6f0f4] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b] whitespace-nowrap shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-4 h-4 shrink-0" /> : <Menu className="w-4 h-4 shrink-0" />}
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Menu Drawer with Separate Segments */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/95 dark:bg-[#151016]/95 px-4 py-4 space-y-3 animate-sm-fade">
          {!user && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="py-2.5 px-3 rounded-xl border border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.2)] bg-white dark:bg-[#2a212b] text-[#24171f] dark:text-[#f6f0f4] text-xs font-extrabold"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  (onOpenSignUp || onOpenAuth)();
                }}
                className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs font-extrabold"
              >
                Sign Up
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => handlePanelClick('home')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
              route === 'student' && activePanel === 'home'
                ? 'bg-[#24171f] dark:bg-[#f6f0f4] text-white dark:text-[#1d0f19]'
                : 'text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Home className="w-4 h-4" />
              <span>Home Page</span>
            </span>
            <span className="text-[11px] opacity-75">মূল পেজ</span>
          </button>

          {/* Separate Menu Segment for Dedicated Panels */}
          <div className="p-2.5 rounded-2xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] space-y-1.5">
            <div className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-[#90507d] dark:text-[#d9a7ca]">
              Course &amp; Feature Panels
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {MENU_PANEL_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = route === 'student' && activePanel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePanelClick(item.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
                        : 'bg-white/80 dark:bg-[#151016]/80 text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-[10px] opacity-75">{item.bnLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {route === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateRoute('student', 'hero');
              }}
              className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-[#ecdfe8] dark:bg-[#2a212b] text-[#90507d] dark:text-[#d9a7ca]"
            >
              ← Student Site
            </button>
          )}
        </div>
      )}
    </header>
  );
}

export function MobileBottomNav({
  activePanel,
  onSelectPanel,
  isLoggedIn,
  onOpenAccount,
}: {
  activePanel: PortalPanel;
  onSelectPanel: (panel: PortalPanel) => void;
  isLoggedIn: boolean;
  onOpenAccount: () => void;
}) {
  const items: Array<{
    id: 'home' | 'courses' | 'routine' | 'practice' | 'profile';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'routine', label: 'Routine', icon: Calendar },
    { id: 'practice', label: 'Exam', icon: GraduationCap },
    { id: 'profile', label: isLoggedIn ? 'Profile' : 'Login', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile Quick Navigation"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] bg-white/95 dark:bg-[#151016]/95 backdrop-blur-lg"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.id !== 'profile' && activePanel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                item.id === 'profile'
                  ? onOpenAccount()
                  : onSelectPanel(item.id)
              }
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors active:scale-95 ${
                isActive
                  ? 'text-[#90507d] dark:text-[#d9a7ca]'
                  : 'text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4]'
              }`}
            >
              <div
                className={`p-1.5 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[#ecdfe8] dark:bg-[#2a212b]'
                    : 'bg-transparent'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
