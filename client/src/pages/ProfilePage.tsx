import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Loader2,
  LogOut,
  Mail,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { useAuth } from '../store/authStore';
import { useGameStore } from '../store/gameStore';
import {
  getSavedTableName,
  getUserInitials,
  saveTableName,
} from '../utils/playerProfile';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { resetGameStore } = useGameStore();

  const [tableName, setTableName] = useState(
    () => getSavedTableName(user?.id) || user?.name || ''
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    saveTableName(user.id, tableName);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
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

  const initials = getUserInitials(user?.name);
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString()
    : '—';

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
          <span className="rounded-full border border-[#315BFF]/50 bg-[#101B45] px-3 py-1 text-[11px] font-bold text-[#A78BFA] uppercase">
            Player Profile
          </span>
        </div>

        {/* Account Summary Card */}
        <div className="rounded-3xl border border-[#315BFF]/45 bg-[#080D25]/90 p-5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#853BFF] bg-gradient-to-br from-[#101B45] to-[#35146B] text-xl font-black text-white shadow-[0_0_20px_rgba(133,59,255,0.4)]">
              {initials}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-black text-white">
                {user?.name}
              </h1>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#A78BFA]">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#315BFF]" />
                {user?.email}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#A78BFA]/75">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#853BFF]" />
                Joined {memberSince}
              </p>
            </div>
          </div>
        </div>

        {/* Editable Table Display Name */}
        <form
          onSubmit={handleSaveName}
          className="rounded-3xl border border-[#315BFF]/35 bg-[#080D25]/85 p-5 backdrop-blur"
        >
          <label
            htmlFor="profileTableName"
            className="flex items-center gap-2 text-xs font-bold tracking-wider text-white uppercase"
          >
            <User className="h-4 w-4 text-[#A78BFA]" />
            Table Display Name
          </label>
          <p className="mt-1 text-xs text-[#A78BFA]/85">
            Shown to your opponent on the game table and top HUD (defaults to
            your account name).
          </p>
          <div className="mt-3 flex gap-2">
            <input
              id="profileTableName"
              type="text"
              maxLength={24}
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              placeholder={user?.name || 'Player'}
              className="min-w-0 flex-1 rounded-xl border border-[#315BFF]/45 bg-[#050611] px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 focus:border-[#853BFF] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#315BFF] to-[#853BFF] px-4 py-2.5 text-xs font-black text-white transition hover:brightness-110"
            >
              {savedNotice ? (
                <>
                  <Check className="h-4 w-4" />
                  Saved
                </>
              ) : (
                'Save'
              )}
            </button>
          </div>
        </form>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex items-center justify-center gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-5 py-3.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          Sign Out
        </button>
      </div>
    </GameShellLayout>
  );
}
