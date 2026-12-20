import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogOut,
  Mic,
  MicOff,
  Volume2,
} from 'lucide-react';
import { ArenaPlayerNavbar } from '../components/ArenaPlayerNavbar';
import { CardArrangementPanel } from '../components/CardArrangementPanel';
import { MatchFoundModal } from '../components/MatchFoundModal';
import { MatchNotification } from '../components/MatchNotification';
import { SharedCardStack } from '../components/SharedCardStack';
import { SpaceBackground } from '../components/SpaceBackground';
import { WaitingRoom } from '../components/WaitingRoom';
import { useGameRoom } from '../hooks/useGameRoom';
import { useVoiceChat } from '../hooks/useVoiceChat';
import { disconnectSocket } from '../services/socket';
import { useAuth } from '../store/authStore';
import { useGameStore } from '../store/gameStore';

function formatPermanentId(
  userCode: string | undefined,
  playerId: string | undefined
): string {
  if (userCode && userCode.trim()) {
    return userCode.trim().toUpperCase();
  }
  if (playerId) {
    return playerId.slice(0, 6).toUpperCase();
  }
  return '000000';
}

export function GameRoomPage() {
  const { roomCode = '' } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { resetGameStore } = useGameStore();
  const {
    gameState,
    session,
    collectionNotice,
    connectionNotice,
    errorMessage,
    isLoading,
    isDrawing,
    isCollecting,
    drawCard,
    collectMatch,
    leaveRoom,
  } = useGameRoom(roomCode);

  const voice = useVoiceChat({
    roomCode: gameState?.roomCode || roomCode,
    sessionToken: session?.sessionToken,
    roomStatus: gameState?.roomStatus,
    players: gameState?.players ?? [],
    myPlayerId: session?.playerId,
    enabled: Boolean(gameState && session?.playerId),
  });

  const [isLeaving, setIsLeaving] = useState(false);
  const [isArrangeOpen, setIsArrangeOpen] = useState(false);

  const handleExitRoom = async (closeRoom: boolean) => {
    if (isLeaving) return;
    setIsLeaving(true);
    try {
      await voice.disconnectVoice('disconnected');
      await leaveRoom({ closeRoom });
    } finally {
      disconnectSocket();
      resetGameStore();
      navigate('/');
    }
  };

  if (isLoading && !gameState) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#050507] px-4 text-center text-white">
        <SpaceBackground />
        <div className="relative z-10 flex flex-col items-center">
          <Loader2 className="h-10 w-10 animate-spin text-white" />
          <p className="arena-player-heading mt-4 text-sm font-bold tracking-wider uppercase">
            Connecting to Room {roomCode.toUpperCase()}...
          </p>
        </div>
      </div>
    );
  }

  if (errorMessage && !gameState) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#050507] px-4 text-white">
        <SpaceBackground />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-rose-500/40 bg-black/85 p-6 text-center shadow-2xl backdrop-blur-md">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h2 className="arena-player-heading mt-3 text-xl font-black uppercase">
            Cannot Enter Room
          </h2>
          <p className="mt-2 text-sm text-rose-200">{errorMessage}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {errorMessage.includes('Shop') && (
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-zinc-200"
              >
                Visit Shop
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-zinc-900 px-5 py-2.5 text-sm font-bold text-white transition hover:border-white/50"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!gameState) {
    return null;
  }

  const isWaitingForOpponent =
    gameState.totalPlayerCount < 2 || gameState.matchStatus === 'WAITING';

  const myPlayer =
    gameState.players.find((p) => p.playerNumber === session?.playerNumber) ??
    gameState.players[0];
  const opponentPlayer =
    gameState.players.find((p) => p.id !== myPlayer?.id) ?? gameState.players[1];

  const isGameActive = gameState.matchStatus === 'IN_PROGRESS';
  const isPendingCollection = gameState.matchStatus === 'PENDING_COLLECTION';

  const isMyTurn =
    isGameActive && session?.playerNumber === gameState.currentTurn;
  const myRemainingPack = myPlayer?.remainingPackCount ?? 0;
  const canClickNextCard =
    isMyTurn && !isPendingCollection && myRemainingPack > 0 && !isDrawing;

  const pendingMatch = gameState.pendingMatch;
  const highlightedCardIds = new Set<string>();
  if (pendingMatch?.actorCard?.playerCardId) {
    highlightedCardIds.add(pendingMatch.actorCard.playerCardId);
  }
  if (pendingMatch?.opponentCard?.playerCardId) {
    highlightedCardIds.add(pendingMatch.opponentCard.playerCardId);
  }

  const isVoiceConnected = voice.connectionStatus === 'connected';
  const myPermanentId = formatPermanentId(user?.userCode, myPlayer?.id);
  const opponentPermanentId = formatPermanentId(undefined, opponentPlayer?.id);

  if (gameState.roomStatus === 'ABANDONED') {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#050507] px-4 text-white">
        <SpaceBackground />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/20 bg-black/85 p-6 text-center shadow-2xl backdrop-blur-md">
          <AlertCircle className="mx-auto h-10 w-10 text-zinc-300" />
          <h2 className="arena-player-heading mt-3 text-xl font-black uppercase">
            Room Closed
          </h2>
          <p className="mt-2 text-sm text-zinc-300">
            {gameState.lastActionMessage ||
              'This game room has been closed and voice chat was disconnected.'}
          </p>
          <button
            type="button"
            onClick={() => {
              disconnectSocket();
              resetGameStore();
              navigate('/');
            }}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-black text-black transition hover:bg-zinc-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (isWaitingForOpponent) {
    return (
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#050507] text-white">
        <SpaceBackground />
        <div className="relative z-10 mx-auto flex h-full w-full max-w-xl flex-col justify-between px-4 py-4">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-black/80 px-3.5 py-2 backdrop-blur-md">
            <span className="arena-player-heading text-xs font-black tracking-wider uppercase">
              Room {gameState.roomCode}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={voice.toggleMicrophone}
                disabled={!isVoiceConnected || voice.isTogglingMic}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  !isVoiceConnected
                    ? 'border-white/10 text-zinc-500'
                    : voice.micEnabled
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/20 bg-zinc-900 text-zinc-300'
                }`}
              >
                {voice.micEnabled ? (
                  <Mic className="h-3 w-3" />
                ) : (
                  <MicOff className="h-3 w-3" />
                )}
                {voice.micEnabled ? 'Mic On' : 'Mic Off'}
              </button>
              <button
                type="button"
                onClick={voice.toggleSpeaker}
                disabled={!isVoiceConnected}
                aria-label="Toggle incoming voice audio"
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  voice.speakerEnabled
                    ? 'border-white/25 bg-zinc-900 text-white'
                    : 'border-rose-400/50 bg-rose-950/60 text-rose-300'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="my-auto overflow-y-auto py-2">
            <WaitingRoom
              gameState={gameState}
              currentPlayerNumber={session?.playerNumber}
              playerVoiceMap={voice.playerVoiceMap}
            />
          </div>

          <div className="safe-area-pb flex justify-center">
            <button
              type="button"
              disabled={isLeaving}
              onClick={() => void handleExitRoom(session?.playerNumber === 1)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-bold tracking-wider text-rose-200 uppercase transition hover:bg-rose-500/25 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {session?.playerNumber === 1 ? 'Close Room' : 'Leave Lobby'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#050507] text-white select-none">
      {/* Stationary Home Page Dark-Space Starfield & Subtle Architectural Grid */}
      <SpaceBackground />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-xl flex-col overflow-hidden border-x border-white/10">
        {/* 1. OPPONENT NAVBAR — TOP */}
        {opponentPlayer && (
          <ArenaPlayerNavbar
            position="top"
            player={opponentPlayer}
            permanentId={opponentPermanentId}
            isActiveTurn={
              gameState.currentTurn === opponentPlayer.playerNumber
            }
            canDraw={false}
            isDrawing={false}
            speakerEnabled={voice.speakerEnabled}
            voiceConnected={isVoiceConnected}
            voiceState={voice.playerVoiceMap[opponentPlayer.id]}
            onToggleSpeaker={voice.toggleSpeaker}
            isArranged={false}
            onToggleArrange={() => {}}
          />
        )}

        {/* 2. CENTRAL GAMEPLAY AREA */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-black/35">
          {/* Reference Arena Grid Pattern + Radial Depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.05)_0%,rgba(0,0,0,0.45)_75%)]"
          />

          {/* Reference Arena Corner Brackets */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 z-10 h-4 w-4 border-t-2 border-l-2 border-white/25"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-2 z-10 h-4 w-4 border-t-2 border-r-2 border-white/25"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-2 z-10 h-4 w-4 border-b-2 border-l-2 border-white/25"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 bottom-2 z-10 h-4 w-4 border-r-2 border-b-2 border-white/25"
          />

          {/* Inline Alerts / Notices */}
          {(connectionNotice ||
            errorMessage ||
            voice.micError ||
            (voice.voiceError && voice.connectionStatus === 'failed')) && (
            <div className="relative z-20 mx-3 mt-1.5 space-y-1">
              {(errorMessage ||
                voice.micError ||
                (voice.voiceError && voice.connectionStatus === 'failed')) && (
                <div
                  role="alert"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-950/80 px-2.5 py-1 text-[11px] font-medium text-rose-200"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span className="truncate">
                    {errorMessage || voice.micError || voice.voiceError}
                  </span>
                </div>
              )}
              {connectionNotice && (
                <div className="rounded-lg border border-white/15 bg-black/75 px-2.5 py-1 text-center text-[11px] font-medium text-zinc-200">
                  {connectionNotice}
                </div>
              )}
            </div>
          )}

          {collectionNotice && (
            <div className="relative z-20 mx-3 mt-1.5">
              <MatchNotification match={collectionNotice} />
            </div>
          )}

          {/* Shared Central Card Stack */}
          <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center p-1 sm:p-2">
            <SharedCardStack
              cards={gameState.sharedBenchCards}
              highlightedCardIds={highlightedCardIds}
            />
          </div>
        </main>

        {/* 3. PLAYER NAVBAR — BOTTOM */}
        {myPlayer && (
          <ArenaPlayerNavbar
            position="bottom"
            player={myPlayer}
            permanentId={myPermanentId}
            isActiveTurn={gameState.currentTurn === myPlayer.playerNumber}
            canDraw={canClickNextCard}
            isDrawing={isDrawing}
            onDrawCard={drawCard}
            speakerEnabled={voice.speakerEnabled}
            voiceConnected={isVoiceConnected}
            voiceState={voice.playerVoiceMap[myPlayer.id]}
            onToggleSpeaker={voice.toggleSpeaker}
            isArranged={isArrangeOpen}
            onToggleArrange={() => setIsArrangeOpen((prev) => !prev)}
          />
        )}
      </div>

      {/* Middle 50% Card Arrangement Overlay Panel */}
      <CardArrangementPanel
        isOpen={isArrangeOpen}
        onClose={() => setIsArrangeOpen(false)}
      />

      {/* Synchronized MATCH FOUND! Popup */}
      {isPendingCollection && pendingMatch && (
        <MatchFoundModal
          pendingMatch={pendingMatch}
          currentPlayerId={session?.playerId}
          isCollecting={isCollecting}
          onConfirmGet={collectMatch}
        />
      )}
    </div>
  );
}
