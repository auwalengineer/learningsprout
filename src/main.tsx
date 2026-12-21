import {createRoot} from 'react-dom/client';
import {Capacitor} from '@capacitor/core';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {loadVoiceManifest} from './utils/speech';
import './index.css';

if (Capacitor.isNativePlatform()) {
  // The native app already serves these files from inside the APK. A service worker would only
  // serve stale cached files after an app update, so remove any that an earlier build installed.
  void navigator.serviceWorker?.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => void registration.unregister());
  });
} else {
  registerSW({immediate: true});
}

// Recorded voice clips; until (or unless) this loads, Ollie speaks with the device voice.
void loadVoiceManifest();

createRoot(document.getElementById('root')!).render(<App />);
