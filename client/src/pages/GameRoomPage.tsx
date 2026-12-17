import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  LogOut,
  Play,
  Sparkles,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { MatchFoundModal } from '../components/MatchFoundModal';
import { MatchNotification } from '../components/MatchNotification';
import { PlayerZone } from '../components/PlayerZone';
import { SharedCardStack } from '../components/SharedCardStack';
import { VoiceChatBar } from '../components/VoiceChatBar';
import { WaitingRoom } from '../components/WaitingRoom';
import { useGameRoom } from '../hooks/useGameRoom';
import { useVoiceChat } from '../hooks/useVoiceChat';
import { disconnectSocket } from '../services/socket';
import { useGameStore } from '../store/gameStore';

export function GameRoomPage() {
  const { roomCode = '' } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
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
    socketConnected,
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

  const [copied, setCopied] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const handleCopyCode = async () => {
    if (!gameState) return;
    try {
      await navigator.clipboard.writeText(gameState.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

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
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-amber-400" />
        <p className="mt-4 text-sm font-medium text-slate-300">
          Connecting to game room {roomCode.toUpperCase()}...
        </p>
      </div>
    );
  }

  if (errorMessage && !gameState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-500/40 bg-slate-900 p-6 text-center shadow-xl">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h2 className="mt-3 text-xl font-bold text-white">
            Cannot Enter Room
          </h2>
          <p className="mt-2 text-sm text-rose-200">{errorMessage}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:brightness-110"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (!gameState) {
    return null;
  }

  const isWaitingForOpponent =
    gameState.totalPlayerCount < 2 || gameState.matchStatus === 'WAITING';

  // Dynamic perspective: Opponent at top, Current viewer at bottom
  const myPlayer =
    gameState.players.find((p) => p.playerNumber === session?.playerNumber) ??
    gameState.players[0];
  const opponentPlayer =
    gameState.players.find((p) => p.id !== myPlayer?.id) ?? gameState.players[1];

  const isGameActive = gameState.matchStatus === 'IN_PROGRESS';
  const isPendingCollection = gameState.matchStatus === 'PENDING_COLLECTION';
  const isGameCompleted = gameState.matchStatus === 'COMPLETED';

  const activeTurnPlayer = gameState.players.find(
    (p) => p.playerNumber === gameState.currentTurn
  );
  const overallWinner = gameState.winnerId
    ? gameState.players.find((p) => p.id === gameState.winnerId)
    : null;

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

  let turnHintText = '';
  if (isPendingCollection) {
    turnHintText = `Match found! Waiting for ${pendingMatch?.winnerName ?? 'winner'} to click GET.`;
  } else if (isGameCompleted) {
    turnHintText = overallWinner
      ? `Game over — ${overallWinner.playerName} wins!`
      : 'Game over — Draw!';
  } else if (myRemainingPack <= 0) {
    turnHintText = 'Your remaining pack is empty.';
  } else if (isMyTurn) {
    turnHintText = `Your turn — click NEXT CARD (${myRemainingPack} left)`;
  } else {
    turnHintText = `Waiting for ${activeTurnPlayer?.playerName ?? 'opponent'}'s turn...`;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 px-3 py-3 sm:px-6 sm:py-4">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3">
        {/* 1. ROOM HEADER AT THE TOP */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-900/90 px-4 py-2.5 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
              Greeting Card Game
            </span>
            <span className="text-slate-600">|</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400">
                Room:
              </span>
              <span className="font-mono text-sm font-black tracking-widest text-white">
                {gameState.roomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                title="Copy room code"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950/70 px-2.5 py-1 font-semibold text-slate-200">
              <Users className="h-3.5 w-3.5 text-indigo-400" />
              {gameState.connectedPlayerCount}/{gameState.totalPlayerCount}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                socketConnected
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {socketConnected ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Reconnecting
                </>
              )}
            </span>
          </div>
        </header>

        {/* Notices */}
        {connectionNotice && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-200">
            {connectionNotice}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {collectionNotice && <MatchNotification match={collectionNotice} />}

        {/* Real-Time LiveKit Voice Chat Bar */}
        {gameState.roomStatus !== 'ABANDONED' && (
          <VoiceChatBar
            connectionStatus={voice.connectionStatus}
            voiceError={voice.voiceError}
            micError={voice.micError}
            micEnabled={voice.micEnabled}
            isTogglingMic={voice.isTogglingMic}
            speakerEnabled={voice.speakerEnabled}
            canPlaybackAudio={voice.canPlaybackAudio}
            audioInputDevices={voice.audioInputDevices}
            selectedMicDeviceId={voice.selectedMicDeviceId}
            players={gameState.players}
            myPlayerId={session?.playerId}
            playerVoiceMap={voice.playerVoiceMap}
            onToggleMicrophone={voice.toggleMicrophone}
            onToggleSpeaker={voice.toggleSpeaker}
            onEnableAudioPlayback={voice.enableAudioPlayback}
            onSelectMicrophone={voice.selectMicrophone}
            onRetryConnection={voice.retryConnection}
          />
        )}

        {gameState.roomStatus === 'ABANDONED' ? (
          <div className="my-auto mx-auto w-full max-w-md rounded-3xl border border-amber-500/35 bg-slate-900/90 p-6 text-center shadow-2xl">
            <AlertCircle className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="mt-3 text-xl font-bold text-white">Room Closed</h2>
            <p className="mt-2 text-sm text-slate-300">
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
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:brightness-110"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </button>
          </div>
        ) : isWaitingForOpponent ? (
          <div className="my-auto flex flex-col items-center gap-4 py-6">
            <WaitingRoom
              gameState={gameState}
              currentPlayerNumber={session?.playerNumber}
              playerVoiceMap={voice.playerVoiceMap}
            />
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
        ) : (
          <>
            {/* 2. OPPONENT'S PLAYER INFORMATION (TOP) */}
            {opponentPlayer && (
              <PlayerZone
                player={opponentPlayer}
                role="opponent"
                isActiveTurn={
                  gameState.currentTurn === opponentPlayer.playerNumber
                }
                isGameActive={isGameActive}
                isPendingCollection={isPendingCollection}
                isWinner={gameState.winnerId === opponentPlayer.id}
                voiceState={voice.playerVoiceMap[opponentPlayer.id]}
              />
            )}

            {/* 3. ONE SHARED CENTRAL CARD-PLAYING AREA */}
            <main className="relative flex min-h-[450px] flex-1 flex-col items-center justify-center overflow-hidden rounded-[2rem] border-4 border-slate-800 bg-[radial-gradient(circle_at_center,_#0f3b32_0%,_#092323_62%,_#06131a_100%)] px-4 py-6 shadow-[inset_0_0_60px_rgba(0,0,0,0.65),0_18px_40px_rgba(0,0,0,0.55)] ring-1 ring-amber-400/25 sm:min-h-[580px] sm:px-10 sm:py-7">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-[1.5rem] border border-amber-300/15"
              />

              {/* Turn / Stack Header Pill */}
              <div className="relative z-10 mb-3 flex flex-wrap items-center justify-center gap-2 rounded-full border border-amber-300/35 bg-slate-950/90 px-4 py-1 text-xs shadow">
                {isGameCompleted ? (
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-300">
                    <Trophy className="h-3.5 w-3.5" />
                    {overallWinner
                      ? `Game Over — ${overallWinner.playerName} Wins (${overallWinner.totalCount} Total)`
                      : 'Game Over — Draw!'}
                  </span>
                ) : isPendingCollection ? (
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    MATCH FOUND! Waiting for {pendingMatch?.winnerName} to click GET
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 font-bold text-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span>Turn #{gameState.turnNumber}</span>
                    <span className="text-slate-600">•</span>
                    <span className={isMyTurn ? 'text-amber-300' : 'text-sky-300'}>
                      {isMyTurn
                        ? 'Your Turn'
                        : `${activeTurnPlayer?.playerName}'s Turn`}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">
                      {gameState.sharedBenchCards.length}{' '}
                      {gameState.sharedBenchCards.length === 1 ? 'card' : 'cards'} in stack
                    </span>
                  </span>
                )}
              </div>

              {/* Single Shared Overlapping Card Stack */}
              <div className="relative z-10 w-full">
                <SharedCardStack
                  cards={gameState.sharedBenchCards}
                  highlightedCardIds={highlightedCardIds}
                />
              </div>
            </main>

            {/* 4. NEXT CARD BUTTON DIRECTLY BELOW THE SHARED CENTRAL CARD STACK */}
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={canClickNextCard ? drawCard : undefined}
                disabled={!canClickNextCard}
                className={`inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl px-8 py-3.5 text-sm font-black tracking-wider uppercase transition-all ${
                  canClickNextCard
                    ? 'cursor-pointer bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/30 hover:brightness-110 active:scale-[0.98]'
                    : 'cursor-not-allowed border border-slate-700 bg-slate-800/80 text-slate-500'
                }`}
              >
                {isDrawing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Playing...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    NEXT CARD
                    <ArrowUpRight className="h-4 w-4" />
                  </>
                )}
              </button>
              <p className="text-center text-xs font-medium text-slate-400">
                {turnHintText}
              </p>
            </div>

            {/* 5. CURRENT PLAYER'S INFORMATION (BOTTOM) */}
            {myPlayer && (
              <PlayerZone
                player={myPlayer}
                role="current"
                isActiveTurn={gameState.currentTurn === myPlayer.playerNumber}
                isGameActive={isGameActive}
                isPendingCollection={isPendingCollection}
                isWinner={gameState.winnerId === myPlayer.id}
                voiceState={voice.playerVoiceMap[myPlayer.id]}
              />
            )}

            {/* 6. QUIT / CLOSE ROOM BUTTONS NEAR CURRENT PLAYER'S INFORMATION */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
              {isGameCompleted ? (
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black text-slate-950 uppercase transition hover:brightness-110"
                >
                  Play Again
                </Link>
              ) : (
                <span className="text-[11px] text-slate-500">
                  All played cards stay upright in the shared central stack
                </span>
              )}

              <div className="flex items-center gap-2">
                {session?.playerNumber === 1 && !isGameCompleted && (
                  <button
                    type="button"
                    disabled={isLeaving}
                    onClick={() => void handleExitRoom(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold tracking-wider text-amber-200 uppercase transition hover:bg-amber-500/25 disabled:opacity-60"
                  >
                    Close Room
                  </button>
                )}
                <button
                  type="button"
                  disabled={isLeaving}
                  onClick={() => void handleExitRoom(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-bold tracking-wider text-rose-200 uppercase transition hover:bg-rose-500/25 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  {isLeaving ? 'Leaving...' : 'QUIT'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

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
