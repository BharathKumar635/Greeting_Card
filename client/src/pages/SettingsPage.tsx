import { useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  LogOut,
  RotateCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { useAuth } from '../store/authStore';
import { useGameStore } from '../store/gameStore';
import {
  getCarouselAutoRotatePref,
  setCarouselAutoRotatePref,
} from '../utils/playerProfile';

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { resetGameStore } = useGameStore();

  const [autoRotate, setAutoRotate] = useState(() =>
    getCarouselAutoRotatePref()
  );
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleToggleAutoRotate = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    setCarouselAutoRotatePref(next);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      resetGameStore();
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <GameShellLayout>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#315BFF]/45 bg-[#080D25]/90 px-3 py-2 text-xs font-bold text-white transition hover:border-[#853BFF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#315BFF]/50 bg-[#101B45] px-3 py-1 text-[11px] font-bold text-[#A78BFA] uppercase">
            <Settings className="h-3.5 w-3.5" />
            Settings
          </span>
        </div>

        {/* Display Preferences */}
        <div className="rounded-3xl border border-[#315BFF]/45 bg-[#080D25]/90 p-5 shadow-xl backdrop-blur">
          <h1 className="text-lg font-black text-white">Game Settings</h1>
          <p className="mt-1 text-xs text-[#A78BFA]">
            Customize your local Home lobby preferences.
          </p>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#050611]/75 p-4">
            <div className="flex items-start gap-3">
              <RotateCw className="mt-0.5 h-5 w-5 text-[#A78BFA]" />
              <div>
                <p className="text-sm font-bold text-white">
                  3D Orbit Auto-Rotate
                </p>
                <p className="text-xs text-[#A78BFA]/80">
                  Continuously orbit greeting cards around the astronaut
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={autoRotate}
              onClick={handleToggleAutoRotate}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition ${
                autoRotate
                  ? 'border-[#853BFF] bg-[#853BFF]'
                  : 'border-[#315BFF]/40 bg-[#101B45]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  autoRotate ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Session & Security Info */}
        <div className="rounded-3xl border border-[#315BFF]/35 bg-[#080D25]/85 p-5 backdrop-blur">
          <div className="flex items-center gap-2.5 text-sm font-bold text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span>Active Account Session</span>
          </div>
          <p className="mt-1 text-xs text-[#A78BFA]">
            Signed in as <span className="font-bold text-white">{user?.email}</span>
          </p>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-5 py-3 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Logout
          </button>
        </div>
      </div>
    </GameShellLayout>
  );
}
