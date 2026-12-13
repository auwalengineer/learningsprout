import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Gamepad2,
  HelpCircle,
  Link2,
  Star,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AVATAR_OPTIONS, BADGE_CATALOG } from './data/curriculum';
import { FamilyProvider, useFamily } from './context/FamilyContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameTimeView } from './components/GameTimeView';
import { JoinAlphabetsView } from './components/JoinAlphabetsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileRewardsView } from './components/ProfileRewardsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuizArenaView } from './components/QuizArenaView';
import { StagesView } from './components/StagesView';
import { playPop } from './utils/soundFx';
import type { AppTab } from './types';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'stages', label: 'Stages', icon: BookOpen },
  { id: 'join', label: 'Join ABC', icon: Link2 },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'rewards', label: 'Rewards', icon: Award },
];

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('stages');
  const { activeProfile, newlyUnlockedBadgeId, clearNewBadgeAlert } = useFamily();

  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === activeProfile.avatarId) || AVATAR_OPTIONS[0];
  const unlockedBadge = newlyUnlockedBadgeId
    ? BADGE_CATALOG.find((b) => b.id === newlyUnlockedBadgeId)
    : null;

  const handleTabChange = (tab: AppTab) => {
    playPop();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Compact Sticky Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 box-content h-12 md:h-16 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleTabChange('stages')}
          className="font-display text-lg md:text-xl font-extrabold tracking-tight text-sky-700 whitespace-nowrap shrink-0"
        >
          PhonicsSprout
        </button>

        {/* Zone 2: Desktop Single-line Nav Links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`min-h-[44px] text-sm font-semibold transition whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-sky-700 border-sky-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install CTA & Active Learner Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => handleTabChange('rewards')}
            className="min-h-[40px] md:min-h-[44px] flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 transition whitespace-nowrap shrink-0"
            aria-label={`Active profile ${activeProfile.name} with ${activeProfile.stars} stars`}
          >
            <img
              src={activeAvatar.imageUrl}
              alt={activeProfile.name}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="text-xs font-bold text-slate-900 max-w-[72px] truncate">
              {activeProfile.name}
            </span>
            <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-amber-700 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
              {activeProfile.stars}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeTab === 'stages' && <StagesView onNavigateTab={handleTabChange} />}
            {activeTab === 'join' && <JoinAlphabetsView />}
            {activeTab === 'quiz' && <QuizArenaView />}
            {activeTab === 'games' && <GameTimeView />}
            {activeTab === 'rewards' && <ProfileRewardsView />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 box-content h-14 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center transition ${
                active ? 'text-sky-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold tracking-tight mt-0.5 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Newly Unlocked Badge Celebration Banner */}
      <AnimatePresence>
        {unlockedBadge && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 left-4 sm:left-auto sm:w-80 z-50 rounded-2xl bg-amber-500 text-white p-4 shadow-xl flex items-center gap-3"
          >
            <span className="text-3xl shrink-0">{unlockedBadge.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
                New Badge Unlocked
              </p>
              <p className="text-sm font-extrabold truncate">{unlockedBadge.title}</p>
            </div>
            <button
              type="button"
              onClick={clearNewBadgeAlert}
              aria-label="Dismiss badge notification"
              className="min-w-[36px] min-h-[36px] rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <FamilyProvider>
        <AppShell />
      </FamilyProvider>
    </ErrorBoundary>
  );
}
