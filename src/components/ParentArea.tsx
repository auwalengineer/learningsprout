import React, { useState } from 'react';
import {
  Check,
  LogIn,
  LogOut,
  Plus,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  AVATAR_OPTIONS,
} from '../data/curriculum';
import { useFamily } from '../context/FamilyContext';
import { playPop, playSuccessChime } from '../utils/soundFx';
import { speak } from '../utils/speech';
import { PWAInstallButton } from './PWAInstallButton';
import type { AgeGroup, AvatarId } from '../types';
import { LINES, hiProfileLine, welcomeProfileLine } from '../data/voiceLines';
import { speechCheckLevel } from '../utils/speechAttempts';
import type { SpeechCheckLevel } from '../types';

interface ParentAreaProps {
  onClose: () => void;
}

/**
 * Grown-up settings, reached only through the ParentGate: learner profiles, cloud backup,
 * voice speed and game time. Moved here unchanged from the old Rewards screen.
 */
export const ParentArea: React.FC<ParentAreaProps> = ({ onClose }) => {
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
  const [speechCheck, setSpeechCheck] = useState<SpeechCheckLevel>(speechCheckLevel(familyPrefs));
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
    speak(welcomeProfileLine(newName));
    setNewName('');
    setShowAddForm(false);
  };

  const handleSaveSettings = async () => {
    playPop();
    await updateFamilyPrefs({
      displayName: familyPrefs.displayName,
      dailyGameLimitMinutes: gameLimit,
      voiceRate,
      speechCheck,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const activeAvatar =
    AVATAR_OPTIONS.find((a) => a.id === activeProfile.avatarId) || AVATAR_OPTIONS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Grown-up settings"
      className="fixed inset-0 z-[60] bg-slate-50 overflow-y-auto pt-safe pb-safe"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-900">Grown-ups</h1>
        <div className="flex items-center gap-3">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-14 h-14 rounded-2xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition"
          >
            <X className="w-7 h-7" />
          </button>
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
                    speak(hiProfileLine(prof.name));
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

          <fieldset>
            <legend className="text-xs font-semibold text-slate-700 mb-1.5">Speaking Check</legend>
            <div className="flex gap-2">
              {(
                [
                  ['gentle', 'Gentle', 'Lets near misses pass. Best for 3-6 year olds.'],
                  ['normal', 'Normal', 'Asks for clearer sounds.'],
                ] as const
              ).map(([value, label, help]) => (
                <label
                  key={value}
                  className={`flex-1 rounded-xl border-2 px-3 py-2 text-xs cursor-pointer ${
                    speechCheck === value ? 'border-sky-500 bg-sky-50' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="speech-check"
                    value={value}
                    checked={speechCheck === value}
                    onChange={() => setSpeechCheck(value)}
                    className="sr-only"
                    aria-label={label}
                  />
                  <span className="block font-bold text-slate-900">{label}</span>
                  <span className="block text-slate-600">{help}</span>
                </label>
              ))}
            </div>
          </fieldset>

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
              onClick={() => speak(LINES.voicePreview, { rate: voiceRate })}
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
    </div>
  );
};
