import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppUser } from '../lib/supabase';

export type ActiveRoute = 'student' | 'admin';

interface NavbarProps {
  route: ActiveRoute;
  onNavigateRoute: (route: ActiveRoute, sectionId?: string) => void;
  user: AppUser | null;
  profileName?: string;
  avatarUrl?: string;
  onOpenAuth: () => void;
  onOpenDashboard: () => void;
}

export function Navbar({
  route,
  onNavigateRoute,
  user,
  profileName,
  avatarUrl,
  onOpenAuth,
  onOpenDashboard,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName = (profileName || user?.name || '').trim().split(/\s+/)[0] || 'Account';

  const handleNavClick = (targetRoute: ActiveRoute, sectionId?: string) => {
    setMobileOpen(false);
    onNavigateRoute(targetRoute, sectionId);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/85 dark:bg-[#151016]/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand */}
        <button
          type="button"
          onClick={() => handleNavClick('student', 'hero')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group"
        >
          <img
            src="/assets/media/favicon.png"
            alt="Samiul Methods"
            className="w-8 h-8 rounded-lg object-cover border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)]"
          />
          <span className="font-extrabold tracking-tight text-base sm:text-lg text-[#24171f] dark:text-[#f6f0f4] group-hover:text-[#90507d] dark:group-hover:text-[#d9a7ca] transition-colors">
            SAMIUL METHODS
          </span>
        </button>

        {/* Zone 2: Navigation (concise student links, single-line) */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
          <button
            type="button"
            onClick={() => handleNavClick('student', 'courses')}
            className={`whitespace-nowrap transition-colors ${
              route === 'student'
                ? 'text-[#5b4553] dark:text-[#dcd0d8] hover:text-[#90507d] dark:hover:text-[#d9a7ca]'
                : 'text-[#766671] dark:text-[#a3959f] hover:text-[#24171f] dark:hover:text-[#f6f0f4]'
            }`}
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('student', 'practice')}
            className="whitespace-nowrap text-[#5b4553] dark:text-[#dcd0d8] hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
          >
            Practice
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('student', 'store')}
            className="whitespace-nowrap text-[#5b4553] dark:text-[#dcd0d8] hover:text-[#90507d] dark:hover:text-[#d9a7ca] transition-colors"
          >
            Store
          </button>
          {route === 'admin' && (
            <button
              type="button"
              onClick={() => handleNavClick('student', 'hero')}
              className="whitespace-nowrap text-[#90507d] dark:text-[#d9a7ca] hover:underline transition-colors"
            >
              ← Student Site
            </button>
          )}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold hover:opacity-90 transition-opacity whitespace-nowrap shadow-sm shadow-[#90507d]/20"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white/20 dark:bg-[#151016]/25 text-white dark:text-[#1d0f19] flex items-center justify-center text-xs font-bold">
                  {displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>{displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="sm-btn-sheen px-4 py-2 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold hover:opacity-95 transition-opacity whitespace-nowrap shadow-sm shadow-[#90507d]/20"
            >
              Login
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] bg-white/95 dark:bg-[#151016]/95 px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNavClick('student', 'courses')}
            className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('student', 'practice')}
            className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
          >
            Practice &amp; Routine
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('student', 'store')}
            className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#24171f] dark:text-[#f6f0f4] hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
          >
            Store &amp; Teachers
          </button>
          {route === 'admin' && (
            <button
              type="button"
              onClick={() => handleNavClick('student', 'hero')}
              className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold bg-[#ecdfe8] dark:bg-[#2a212b] text-[#90507d] dark:text-[#d9a7ca]"
            >
              ← Student Site
            </button>
          )}
        </div>
      )}
    </header>
  );
}
