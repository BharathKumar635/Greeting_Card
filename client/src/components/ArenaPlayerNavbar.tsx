import { ListFilter, Volume2, VolumeX } from 'lucide-react';
import { PlayerStateView } from '../types/game';
import { PlayerVoiceState } from '../types/voice';
import { CardDeckButton } from './CardDeckButton';

interface ArenaPlayerNavbarProps {
  position: 'top' | 'bottom';
  player: PlayerStateView;
  permanentId: string;
  isActiveTurn: boolean;
  canDraw: boolean;
  isDrawing: boolean;
  onDrawCard?: () => void;
  speakerEnabled: boolean;
  voiceConnected: boolean;
  voiceState?: PlayerVoiceState;
  onToggleSpeaker: () => void;
  isArranged: boolean;
  onToggleArrange: () => void;
}

export function ArenaPlayerNavbar({
  position,
  player,
  permanentId,
  isActiveTurn,
  canDraw,
  isDrawing,
  onDrawCard,
  speakerEnabled,
  voiceConnected,
  voiceState,
  onToggleSpeaker,
  isArranged,
  onToggleArrange,
}: ArenaPlayerNavbarProps) {
  const isTop = position === 'top';
  const isSpeaking = Boolean(voiceState?.isSpeaking);

  const playerIdentityBlock = (
    <div
      className={`flex min-w-0 flex-col gap-1.5 ${
        isTop ? 'items-start' : 'items-start'
      }`}
    >
      {isTop ? (
        <>
          <div className="flex max-w-full items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full transition-all ${
                isSpeaking
                  ? 'animate-pulse bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                  : player.connected
                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.65)]'
                    : 'bg-zinc-500'
              }`}
            />
            <span
              className="arena-player-heading truncate text-xs font-black tracking-wider uppercase sm:text-sm"
              title={player.playerName}
            >
              {player.playerName}
            </span>
          </div>
          <span className="inline-flex max-w-full items-center rounded-md border border-white/15 bg-zinc-900/90 px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-wide text-zinc-300 shadow-inner sm:text-[10px]">
            <span className="whitespace-nowrap">ID #{permanentId}</span>
          </span>
        </>
      ) : (
        <>
          <span className="inline-flex max-w-full items-center rounded-md border border-white/15 bg-zinc-900/90 px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-wide text-zinc-300 shadow-inner sm:text-[10px]">
            <span className="whitespace-nowrap">ID #{permanentId}</span>
          </span>
          <div className="flex max-w-full items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full transition-all ${
                isSpeaking
                  ? 'animate-pulse bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                  : player.connected
                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.65)]'
                    : 'bg-zinc-500'
              }`}
            />
            <span
              className="arena-player-heading truncate text-xs font-black tracking-wider uppercase sm:text-sm"
              title={player.playerName}
            >
              {player.playerName}
            </span>
          </div>
        </>
      )}
    </div>
  );

  const speakerAndArrangeRow = (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={onToggleSpeaker}
        disabled={!voiceConnected}
        aria-pressed={speakerEnabled}
        aria-label={
          speakerEnabled ? 'Mute incoming voice audio' : 'Unmute incoming voice audio'
        }
        title={
          !voiceConnected
            ? 'Voice connecting...'
            : speakerEnabled
              ? 'Speaker ON (click to mute incoming audio)'
              : 'Speaker OFF (click to unmute incoming audio)'
        }
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
          !voiceConnected
            ? 'cursor-not-allowed border-white/10 bg-zinc-900/70 text-zinc-500'
            : speakerEnabled
              ? 'border-white/30 bg-zinc-900/95 text-white shadow-[0_4px_14px_rgba(0,0,0,0.85)] hover:border-white/60'
              : 'border-rose-400/50 bg-rose-950/60 text-rose-300 shadow-[0_4px_14px_rgba(0,0,0,0.85)] hover:border-rose-400'
        }`}
      >
        {speakerEnabled ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" />
        )}
      </button>

      <button
        type="button"
        onClick={isTop ? undefined : onToggleArrange}
        disabled={isTop}
        aria-pressed={!isTop && isArranged}
        title={
          isTop
            ? 'Only your own cards can be arranged'
            : isArranged
              ? 'Close card arrangement panel'
              : 'Open card arrangement panel'
        }
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[10px] font-extrabold tracking-widest uppercase transition active:scale-95 sm:px-3.5 ${
          isTop
            ? 'cursor-not-allowed border-white/15 bg-zinc-900/75 text-zinc-400 opacity-70'
            : isArranged
              ? 'border-white/75 bg-white text-black shadow-[0_0_14px_rgba(255,255,255,0.45)]'
              : 'border-white/20 bg-zinc-900/95 text-zinc-200 shadow-[0_4px_14px_rgba(0,0,0,0.85)] hover:border-white/45'
        }`}
      >
        <ListFilter className="h-3 w-3 shrink-0" />
        <span>Arrange</span>
      </button>
    </div>
  );

  const deckLogoControl = (
    <CardDeckButton
      role={isTop ? 'opponent' : 'current'}
      remainingCount={player.remainingPackCount}
      isActiveTurn={isActiveTurn}
      canDraw={canDraw}
      isDrawing={isDrawing}
      onDraw={onDrawCard}
    />
  );

  const statsColumn = (
    <div className="flex w-[80px] shrink-0 flex-col gap-1 sm:w-[92px]">
      <div className="flex items-center justify-between rounded-md border border-white/15 bg-zinc-900/90 px-2 py-0.5 text-[10px] sm:text-[11px]">
        <span className="font-semibold text-zinc-300">Total:</span>
        <span className="font-black tabular-nums text-white">
          {player.totalCount}
        </span>
      </div>
      <div className="flex items-center justify-between rounded-md border border-white/10 bg-zinc-950/90 px-2 py-0.5 text-[10px] sm:text-[11px]">
        <span className="font-medium text-zinc-500">Loss:</span>
        <span className="font-bold tabular-nums text-zinc-300">
          {player.lostCount}
        </span>
      </div>
      <div className="flex items-center justify-between rounded-md border border-white/15 bg-zinc-900/85 px-2 py-0.5 text-[10px] sm:text-[11px]">
        <span className="font-semibold text-zinc-400">Gain:</span>
        <span className="font-bold tabular-nums text-zinc-100">
          {player.earnedCount}
        </span>
      </div>
    </div>
  );

  return (
    <nav
      aria-label={isTop ? 'Opponent Arena Navbar' : 'Player Arena Navbar'}
      className={`relative z-20 shrink-0 border-white/10 bg-black/80 px-3 backdrop-blur-md sm:px-4 ${
        isTop
          ? 'safe-area-pt border-b pb-2.5'
          : 'safe-area-pb border-t pt-2.5'
      }`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 sm:gap-3">
        {/* Left: Player Name & Permanent Player ID */}
        {playerIdentityBlock}

        {/* Center: Speaker + Arrange & Stacked Card Deck Logo */}
        <div className="flex flex-col items-center gap-1.5">
          {isTop ? (
            <>
              {speakerAndArrangeRow}
              {deckLogoControl}
            </>
          ) : (
            <>
              {deckLogoControl}
              {speakerAndArrangeRow}
            </>
          )}
        </div>

        {/* Right: Total / Loss / Gain Stat Pills */}
        {statsColumn}
      </div>
    </nav>
  );
}
