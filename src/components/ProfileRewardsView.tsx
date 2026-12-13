import React, { useState } from 'react';
import {
  Check,
  LogIn,
  LogOut,
  Plus,
  Sliders,
  Star,
  Trash2,
  Trophy,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  AVATAR_OPTIONS,
  BADGE_CATALOG,
  REWARD_CHEST_IMAGE,
} from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSuccessChime } from '../utils/soundFx';
import { speak, speakSpellWord } from '../utils/speech';
import type { AgeGroup, AvatarId } from '../types';

export const ProfileRewardsView: React.FC = () => {
  const {
    user,
    familyPrefs,
    profiles,
    activeProfile,
    recentResults,
    signInWithGoogle,
    signOutUser,
    setActiveProfileId,
    createChildProfile,
    deleteChildProfile,
    updateFamilyPrefs,
  } = useFamily();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState<AgeGroup>('5-6');
  const [newAvatar, setNewAvatar] = useState<AvatarId>('lion');

  const [voiceRate, setVoiceRate] = useState(familyPrefs.voiceRate);
  const [gameLimit, setGameLimit] = useState(familyPrefs.dailyGameLimitMinutes);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    playSuccessChime();
    await createChildProfile({
      name: newName,
      ageGroup: newAge,
      avatarId: newAvatar,
    });
    speak(`Welcome ${newName}! Let's learn phonics together!`);
    setNewName('');
    setShowAddForm(false);
  };

  const handleSaveSettings = async () => {
    playPop();
    await updateFamilyPrefs({
      displayName: familyPrefs.displayName,
      dailyGameLimitMinutes: gameLimit,
      voiceRate,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === activeProfile.avatarId) || AVATAR_OPTIONS[0];

  return (
    <div className="space-y-6">
      {/* Rewards Treasure Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-center gap-5">
        <img
          src={REWARD_CHEST_IMAGE}
          alt="Reward Treasure Chest"
          referrerPolicy="no-referrer"
          className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover border border-amber-200 shrink-0"
        />
        <div className="flex-1 text-center sm:text-left">
          <p className="text-xs font-semibold text-amber-700">
            {activeProfile.name}'s Trophy Room · Age {activeProfile.ageGroup}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
            Profiles & Reward Chest
          </h1>
          <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm font-bold text-slate-700 tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-amber-600">
              <Star className="w-4 h-4 fill-amber-400" />
              {activeProfile.stars} Stars
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{activeProfile.xp} XP</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{activeProfile.unlockedBadgeIds.length}/{BADGE_CATALOG.length} Badges</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{Math.round(activeProfile.gameTimeSeconds / 60)}m Played</span>
          </div>
        </div>
      </div>

      {/* Child Profile Switcher */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Learner Profiles</h2>
            <p className="text-xs text-slate-500">Tap a child profile to switch progress & rewards</p>
          </div>
          {profiles.length < 6 && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-sky-700 transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Child</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((prof) => {
            const avatar = AVATAR_OPTIONS.find((a) => a.id === prof.avatarId) || AVATAR_OPTIONS[0];
            const isSelected = prof.id === activeProfile.id;
            return (
              <div
                key={prof.id}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                  isSelected
                    ? 'bg-sky-50 border-sky-400 ring-1 ring-sky-300'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    playPop();
                    setActiveProfileId(prof.id);
                    speak(`Hi ${prof.name}!`);
                  }}
                  className="flex items-center gap-3 flex-1 text-left min-w-0 min-h-[44px]"
                >
                  <img
                    src={avatar.imageUrl}
                    alt={avatar.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white shadow-sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{prof.name}</p>
                    <p className="text-xs text-slate-600 tabular-nums">
                      Stage {prof.currentStage} · {prof.stars} stars
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {isSelected && (
                    <span className="w-7 h-7 rounded-full bg-sky-600 text-white flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void deleteChildProfile(prof.id)}
                      aria-label={`Remove ${prof.name}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {showAddForm && (
          <form
            onSubmit={(e) => void handleCreateProfile(e)}
            className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Child's Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Zainab"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Age Group
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['3-4', '5-6', '7-8'] as AgeGroup[]).map((age) => (
                    <button
                      key={age}
                      type="button"
                      onClick={() => setNewAge(age)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold border transition ${
                        newAge === age
                          ? 'bg-sky-600 border-sky-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      {age} yrs
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Pick Mascot Buddy</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setNewAvatar(av.id)}
                    className={`min-h-[52px] p-2 rounded-xl border flex items-center gap-2.5 text-left transition ${
                      newAvatar === av.id
                        ? 'bg-sky-50 border-sky-500 ring-1 ring-sky-400'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <img
                      src={av.imageUrl}
                      alt={av.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg object-cover shrink-0"
                    />
                    <span className="text-xs font-bold text-slate-900 truncate">{av.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Create Profile
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Collectible Badges Grid */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>Sticker & Trophy Shelf</span>
          </h2>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {activeProfile.unlockedBadgeIds.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = activeProfile.unlockedBadgeIds.includes(badge.id);
            return (
              <motion.div
                key={badge.id}
                whileHover={unlocked ? { scale: 1.02 } : undefined}
                className={`rounded-2xl border p-3.5 text-center transition ${
                  unlocked
                    ? `${badge.colorClass} shadow-sm`
                    : 'bg-slate-50 border-slate-200 opacity-60'
                }`}
              >
                <div className="text-3xl mb-1.5">{badge.icon}</div>
                <p className="text-xs font-extrabold text-slate-900">{badge.title}</p>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {unlocked ? badge.description : badge.requirementText}
                </p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Mastered Words Bank */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Mastered Words</h2>
            <p className="text-xs text-slate-500">Tap any word to hear it spelled aloud</p>
          </div>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {activeProfile.masteredWords.length} words
          </span>
        </div>

        {activeProfile.masteredWords.length === 0 ? (
          <p className="text-sm text-slate-500 py-2">
            Spell words in Learning Stages or Snap & Blend to collect them here!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeProfile.masteredWords.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => speakSpellWord(word)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-display font-bold text-sm inline-flex items-center gap-1.5 hover:bg-emerald-100 transition"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{word}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Parent Cloud Sync & Voice Settings */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={activeAvatar.imageUrl}
              alt={activeAvatar.name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover shrink-0"
            />
            <div>
              <h2 className="text-base font-bold text-slate-900">Family Cloud Backup</h2>
              <p className="text-xs text-slate-600">
                {user
                  ? `Synced as ${user.displayName || user.email}`
                  : 'Playing locally · Sign in with Google to save across Android devices'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-2 hover:bg-slate-100 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-2 hover:bg-slate-800 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google to Sync Profiles</span>
            </button>
          )}

          {recentResults.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500">Recent Quiz & Practice History</p>
              {recentResults.slice(0, 3).map((res) => (
                <div
                  key={res.id}
                  className="flex items-center justify-between text-xs text-slate-700 py-1"
                >
                  <span className="font-semibold capitalize">
                    {res.mode} · Stage {res.stageId}
                  </span>
                  <span className="tabular-nums font-bold text-amber-700">
                    {res.score}% · +{res.starsEarned} stars
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-600" />
            <span>Voice & Game Time Controls</span>
          </h2>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
              <span>Voice Guidance Speed</span>
              <span className="tabular-nums">{voiceRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.2}
              step={0.05}
              value={voiceRate}
              onChange={(e) => setVoiceRate(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
              <span>Daily Game Time Goal</span>
              <span className="tabular-nums">{gameLimit} minutes</span>
            </div>
            <input
              type="range"
              min={10}
              max={60}
              step={5}
              value={gameLimit}
              onChange={(e) => setGameLimit(Number(e.target.value))}
              className="w-full accent-cyan-600"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition"
            >
              Save Controls
            </button>
            <button
              type="button"
              onClick={() => speak('Hello! This is how fast my voice sounds!', { rate: voiceRate })}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold hover:bg-slate-200 transition"
            >
              Test Voice
            </button>
            {savedNotice && (
              <span className="text-xs font-bold text-emerald-700">Saved!</span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
