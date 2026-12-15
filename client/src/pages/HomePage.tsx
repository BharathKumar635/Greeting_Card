import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Layers,
  Loader2,
  LogOut,
  PlusCircle,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  createRoomApi,
  getOrCreateClientToken,
  joinRoomApi,
  saveRoomSession,
} from '../services/api';
import { useAuth } from '../store/authStore';
import { useGameStore } from '../store/gameStore';

export function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { resetGameStore } = useGameStore();

  const [playerName, setPlayerName] = useState(user?.name ?? '');
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name && !playerName) {
      setPlayerName(user.name);
    }
  }, [user?.name, playerName]);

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

  const handleCreateRoom = async () => {
    setError(null);
    setIsCreating(true);
    try {
      const clientToken = getOrCreateClientToken();
      const result = await createRoomApi({
        playerName: playerName.trim() || user?.name || undefined,
        sessionToken: clientToken,
      });

      saveRoomSession({
        roomCode: result.roomCode,
        playerId: result.playerId,
        playerNumber: result.playerNumber,
        sessionToken: result.sessionToken,
      });

      navigate(`/room/${result.roomCode}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create game room.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalized = roomCodeInput.trim().toUpperCase();
    if (!normalized) {
      setError('Please enter a room code to join.');
      return;
    }

    if (!/^[A-Z0-9]{6}$/.test(normalized)) {
      setError(
        'Invalid room code. Please enter a valid 6-character alphanumeric code.'
      );
      return;
    }

    setIsJoining(true);
    try {
      const clientToken = getOrCreateClientToken();
      const result = await joinRoomApi({
        roomCode: normalized,
        playerName: playerName.trim() || user?.name || undefined,
        sessionToken: clientToken,
      });

      saveRoomSession({
        roomCode: result.roomCode,
        playerId: result.playerId,
        playerNumber: result.playerNumber,
        sessionToken: result.sessionToken,
      });

      navigate(`/room/${result.roomCode}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to join game room.'
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950 via-slate-950 to-slate-950 px-4 py-10">
      <div className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-amber-500/10 blur-3xl" />

      {/* Authenticated User Profile Header */}
      {user && (
        <div className="relative mb-5 flex w-full max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/85 px-4 py-3 shadow-lg backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-200">
              <User className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-white">
                  {user.name}
                </span>
                {user.emailVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <BadgeCheck className="h-3 w-3" />
                    Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-60"
          >
            {isLoggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            Logout
          </button>
        </div>
      )}

      <div className="relative w-full max-w-lg rounded-3xl border border-slate-800/90 bg-slate-900/85 p-6 shadow-2xl backdrop-blur sm:p-8">
        {/* Title & Badge */}
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/20 to-indigo-500/20 text-amber-300 shadow-lg shadow-amber-500/10">
            <Layers className="h-8 w-8" />
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Two-Player Real-Time Card Battle
          </div>

          <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl">
            GREETING CARD GAME
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Draw Tollywood Heroes, Heroines &amp; Animated Stars from your
            50-card pack. Match your opponent&apos;s character on the table to
            win the round!
          </p>
        </div>

        {/* Display Name */}
        <div className="mt-6">
          <label
            htmlFor="playerName"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
          >
            Table Display Name
          </label>
          <input
            id="playerName"
            type="text"
            maxLength={24}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder={user?.name || 'Defaults to Player 1 / Player 2'}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
          />
        </div>

        {/* Error Display */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Main Actions */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleCreateRoom}
            disabled={isCreating || isJoining}
            className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlusCircle className="h-4 w-4" />
            )}
            Create Room
          </button>

          <button
            type="button"
            onClick={() => {
              setShowJoinForm((prev) => !prev);
              setError(null);
            }}
            disabled={isCreating || isJoining}
            className="flex items-center justify-center gap-2 rounded-2xl border border-indigo-400/50 bg-indigo-600/20 px-5 py-3.5 text-sm font-bold text-indigo-100 transition hover:bg-indigo-600/35 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Users className="h-4 w-4" />
            Join Room
          </button>
        </div>

        {/* Join Room Form */}
        {showJoinForm && (
          <form
            onSubmit={handleJoinRoom}
            className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
          >
            <label
              htmlFor="roomCode"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
            >
              Enter 6-Character Room Code
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="roomCode"
                type="text"
                maxLength={6}
                value={roomCodeInput}
                onChange={(e) =>
                  setRoomCodeInput(e.target.value.toUpperCase())
                }
                placeholder="e.g. AB1234"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 font-mono text-base font-bold uppercase tracking-[0.2em] text-amber-300 placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isJoining}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isJoining ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Join
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
