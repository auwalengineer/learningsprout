import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, setMuted, subscribeMuted } from '../../utils/audioSettings';

export const MuteToggle: React.FC = () => {
  const [muted, setMutedState] = useState(isMuted());

  useEffect(() => subscribeMuted(setMutedState), []);

  return (
    <button
      type="button"
      onClick={() => setMuted(!muted)}
      aria-label={muted ? 'Unmute' : 'Mute'}
      className={`w-12 h-12 rounded-2xl flex items-center justify-center transition shrink-0 ${
        muted ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-700'
      }`}
    >
      {muted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6" />}
    </button>
  );
};
