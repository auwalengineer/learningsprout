import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AVATAR_OPTIONS, BADGE_CATALOG } from './data/curriculum';
import { FamilyProvider, useFamily } from './context/FamilyContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameTimeView } from './components/GameTimeView';
import { JoinAlphabetsView } from './components/JoinAlphabetsView';
import { MuteToggle } from './components/kid/MuteToggle';
import { StartScreen } from './components/kid/StartScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileRewardsView } from './components/ProfileRewardsView';
import { QuizArenaView } from './components/QuizArenaView';
import { StagesView } from './components/StagesView';
import { playPop } from './utils/soundFx';
import { speak, stopSpeaking } from './utils/speech';
import type { AppTab } from './types';
import { TAB_LINES } from './data/voiceLines';

// Children can't read yet: each tab is a picture, and tapping it says its name out loud.
// `label` is only the accessible name for screen readers and grown-ups.
const NAV_ITEMS: Array<{ id: AppTab; label: string; picture: string; spoken: string }> = [
  { id: 'stages', label: 'Stages', picture: '🏝️', spoken: TAB_LINES.stages },
  { id: 'join', label: 'Join ABC', picture: '🔗', spoken: TAB_LINES.join },
  { id: 'quiz', label: 'Quiz', picture: '❓', spoken: TAB_LINES.quiz },
  { id: 'games', label: 'Games', picture: '🎮', spoken: TAB_LINES.games },
  { id: 'rewards', label: 'Rewards', picture: '🏆', spoken: TAB_LINES.rewards },
];

const AppShell: React.FC = () => {
  const [started, setStarted] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('stages');
  const { activeProfile, newlyUnlockedBadgeId, clearNewBadgeAlert } = useFamily();

  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === activeProfile.avatarId) || AVATAR_OPTIONS[0];
  const unlockedBadge = newlyUnlockedBadgeId
    ? BADGE_CATALOG.find((b) => b.id === newlyUnlockedBadgeId)
    : null;

  const handleTabChange = (tab: AppTab) => {
    const item = NAV_ITEMS.find((n) => n.id === tab);
    stopSpeaking();
    playPop();
    if (item) speak(item.spoken);
    setActiveTab(tab);
  };

  if (!started) {
    return <StartScreen childName={activeProfile.name} onStart={() => setStarted(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 box-content h-16 pt-safe bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleTabChange('rewards')}
          className="min-h-[52px] flex items-center gap-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 pl-1.5 pr-3 py-1.5 transition shrink-0"
          aria-label={`${activeProfile.name}, ${activeProfile.stars} stars`}
        >
          <img
            src={activeAvatar.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover shrink-0"
          />
          <span className="text-base font-extrabold text-slate-900 max-w-[96px] truncate">
            {activeProfile.name}
          </span>
          <span className="inline-flex items-center gap-1 text-base font-extrabold text-amber-700 tabular-nums">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            {activeProfile.stars}
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-3" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              active={activeTab === item.id}
              onSelect={handleTabChange}
              className="w-16 h-14 rounded-2xl"
            />
          ))}
        </nav>

        <MuteToggle />
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] md:pb-10">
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

      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 box-content h-20 pb-safe bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center px-1"
      >
        {NAV_ITEMS.map((item) => (
          <NavButton
            key={item.id}
            item={item}
            active={activeTab === item.id}
            onSelect={handleTabChange}
            className="mx-auto w-16 h-16 rounded-2xl"
          />
        ))}
      </nav>

      <AnimatePresence>
        {unlockedBadge && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 left-4 sm:left-auto sm:w-80 z-50 rounded-2xl bg-amber-500 text-white p-4 shadow-xl flex items-center gap-3"
          >
            <span className="text-5xl shrink-0">{unlockedBadge.icon}</span>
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
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineIndicator />
    </div>
  );
};

const NavButton: React.FC<{
  item: (typeof NAV_ITEMS)[number];
  active: boolean;
  onSelect: (tab: AppTab) => void;
  className: string;
}> = ({ item, active, onSelect, className }) => (
  <button
    type="button"
    onClick={() => onSelect(item.id)}
    aria-label={item.label}
    aria-current={active ? 'page' : undefined}
    className={`flex items-center justify-center text-4xl transition active:scale-90 ${className} ${
      active ? 'bg-sky-100 ring-4 ring-sky-400 scale-105' : 'opacity-70 hover:opacity-100'
    }`}
  >
    <span aria-hidden="true">{item.picture}</span>
  </button>
);

export default function App() {
  return (
    <ErrorBoundary>
      <FamilyProvider>
        <AppShell />
      </FamilyProvider>
    </ErrorBoundary>
  );
}
