import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Loader2,
  PlusCircle,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  createRoomApi,
  getOrCreateClientToken,
  joinRoomApi,
  saveRoomSession,
} from '../services/api';
import { useAuth } from '../store/authStore';
import { getSavedTableName } from '../utils/playerProfile';

interface PlayWithFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PlayWithFriendsModal({
  isOpen,
  onClose,
}: PlayWithFriendsModalProps) {
  const navigate = useNavigate();
  const { user, accountProfile } = useAuth();
  const MIN_CARDS_TO_PLAY = 10;
  const MIN_CARDS_MESSAGE =
    'You need at least 10 cards to play. Visit the Shop to get more cards.';
  const ownedCardCount =
    accountProfile?.inventorySummary.totalCardsOwned ?? null;
  const hasInsufficientCards =
    ownedCardCount !== null && ownedCardCount < MIN_CARDS_TO_PLAY;

  const [playerName, setPlayerName] = useState(
    () => getSavedTableName(user?.id) || user?.name || ''
  );
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const saved = getSavedTableName(user?.id);
    if (saved) {
      setPlayerName(saved);
    } else if (user?.name && !playerName) {
      setPlayerName(user.name);
    }
  }, [isOpen, user?.id, user?.name]);

  if (!isOpen) {
    return null;
  }

  const handleCreateRoom = async () => {
    setError(null);
    if (hasInsufficientCards) {
      setError(MIN_CARDS_MESSAGE);
      return;
    }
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

      onClose();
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

    if (hasInsufficientCards) {
      setError(MIN_CARDS_MESSAGE);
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

      onClose();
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="play-with-friends-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050611]/82 px-4 py-6 backdrop-blur-md"
    >
      <div className="animate-match-pop relative w-full max-w-md overflow-hidden rounded-3xl border border-[#853BFF]/60 bg-gradient-to-b from-[#101B45] via-[#080D25] to-[#050611] p-5 shadow-[0_24px_70px_rgba(5,6,17,0.95)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-[#853BFF]/20 blur-3xl"
        />

        {/* Modal Header */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#315BFF]/60 bg-[#315BFF]/20 text-white">
              <Users className="h-5 w-5 text-[#A78BFA]" />
            </div>
            <div>
              <h2
                id="play-with-friends-title"
                className="text-lg font-black tracking-wide text-white sm:text-xl"
              >
                Play with Friends
              </h2>
              <p className="text-xs font-medium text-[#A78BFA]">
                Create a private table or enter a 6-digit room code
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Play with Friends"
            className="rounded-xl border border-[#315BFF]/40 bg-[#080D25] p-2 text-[#A78BFA] transition hover:border-[#853BFF] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Table Display Name */}
        <div className="relative mt-5">
          <label
            htmlFor="modalPlayerName"
            className="block text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase"
          >
            Table Display Name
          </label>
          <input
            id="modalPlayerName"
            type="text"
            maxLength={24}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder={user?.name || 'Defaults to Player 1 / Player 2'}
            className="mt-1.5 w-full rounded-xl border border-[#315BFF]/45 bg-[#050611]/90 px-3.5 py-2.5 text-sm font-semibold text-white placeholder-slate-500 transition focus:border-[#853BFF] focus:outline-none"
          />
        </div>

        {/* Error Display */}
        {(error || hasInsufficientCards) && (
          <div
            role="alert"
            className="relative mt-4 flex flex-col gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3 text-xs font-medium text-rose-100 sm:text-sm"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error || MIN_CARDS_MESSAGE}</span>
            </div>
            {(hasInsufficientCards || (error && error.includes('Shop'))) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/shop');
                }}
                className="self-start rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 transition hover:brightness-110"
              >
                Visit Shop
              </button>
            )}
          </div>
        )}

        {/* Create Room Option */}
        <div className="relative mt-5 rounded-2xl border border-[#853BFF]/45 bg-[#35146B]/30 p-4">
          <p className="text-xs font-semibold text-white/90">
            Host a new 2-player room and share your code
          </p>
          <button
            type="button"
            onClick={handleCreateRoom}
            disabled={isCreating || isJoining}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#315BFF] to-[#853BFF] px-5 py-3 text-sm font-black text-white shadow-[0_8px_22px_rgba(49,91,255,0.35)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlusCircle className="h-4 w-4" />
            )}
            Create Room
          </button>
        </div>

        {/* Divider */}
        <div className="relative my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#315BFF]/30" />
          <span className="text-[11px] font-bold tracking-widest text-[#A78BFA]/80 uppercase">
            OR JOIN BY CODE
          </span>
          <div className="h-px flex-1 bg-[#315BFF]/30" />
        </div>

        {/* Join Room Form */}
        <form
          onSubmit={handleJoinRoom}
          className="relative rounded-2xl border border-[#315BFF]/40 bg-[#080D25]/90 p-4"
        >
          <label
            htmlFor="modalRoomCode"
            className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#315BFF]" />
            Enter 6-Character Room Code
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="modalRoomCode"
              type="text"
              maxLength={6}
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. AB1234"
              className="min-w-0 flex-1 rounded-xl border border-[#315BFF]/45 bg-[#050611] px-3.5 py-2.5 font-mono text-base font-bold uppercase tracking-[0.2em] text-white placeholder-slate-600 focus:border-[#853BFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isJoining || isCreating}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#315BFF]/60 bg-[#101B45] px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#315BFF] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isJoining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Join Room
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
