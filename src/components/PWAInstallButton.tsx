import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { usePWAInstall } from '../hooks/usePWAInstall';

// Inside the Android/iOS app shell the app is already installed natively.
const IS_NATIVE_APP = Capacitor.isNativePlatform();

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (IS_NATIVE_APP || isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[44px] flex items-center gap-2 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="min-h-[44px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap shrink-0"
        title="Install on Android or Phone"
      >
        <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
        <span className="hidden sm:inline">Android App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install PhonicsSprout App"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl border border-slate-100">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <Smartphone className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isIOS ? 'Add to Home Screen' : 'Install on Android'}
                </h3>
                <p className="text-xs text-slate-500">Play offline full-screen like a native app</p>
              </div>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-600 bg-slate-50 rounded-2xl p-4">
                <li>1. Tap the <strong>Share</strong> icon in Safari.</li>
                <li>2. Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>3. Tap <strong>Add</strong> to launch SproutABC!</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-600 bg-slate-50 rounded-2xl p-4">
                <li>1. Open this app in <strong>Chrome on Android</strong>.</li>
                <li>2. Tap the <strong>3-dot menu</strong> in the top corner.</li>
                <li>3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
