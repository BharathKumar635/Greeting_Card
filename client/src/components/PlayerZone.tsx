import {
  Layers,
  Mic,
  MicOff,
  Package,
  TrendingDown,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PlayerStateView } from '../types/game';
import { PlayerVoiceState } from '../types/voice';

interface PlayerZoneProps {
  player: PlayerStateView;
  role: 'opponent' | 'current';
  isActiveTurn: boolean;
  isGameActive: boolean;
  isPendingCollection: boolean;
  isWinner: boolean;
  voiceState?: PlayerVoiceState;
}

export function PlayerZone({
  player,
  role,
  isActiveTurn,
  isGameActive,
  isPendingCollection,
  isWinner,
  voiceState,
}: PlayerZoneProps) {
  const isOpponent = role === 'opponent';
  const isSpeaking = Boolean(voiceState?.isSpeaking);
  const micOn = Boolean(voiceState?.micEnabled);

  return (
    <section
      aria-label={isOpponent ? 'Opponent Information' : 'Current Player Information'}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 backdrop-blur-md transition-all ${
        isActiveTurn && (isGameActive || isPendingCollection)
          ? isOpponent
            ? 'border-sky-400/70 bg-slate-900/90 shadow-lg shadow-sky-500/10'
            : 'border-amber-400/75 bg-slate-900/90 shadow-lg shadow-amber-500/15'
          : isWinner
            ? 'border-emerald-400/70 bg-emerald-950/45'
            : 'border-white/10 bg-slate-900/75'
      }`}
    >
      {/* Player Name & Connection Status */}
      <div className="flex items-center gap-3">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-xl border text-xs font-black transition-all ${
            isSpeaking
              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 ring-2 ring-emerald-400/75 shadow-[0_0_14px_rgba(16,185,129,0.45)]'
              : isOpponent
                ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                : 'border-amber-400/45 bg-amber-500/20 text-amber-200'
          }`}
        >
          P{player.playerNumber}
        </span>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-white sm:text-base">
              {player.playerName}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                isOpponent
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'bg-amber-500/25 text-amber-200'
              }`}
            >
              {isOpponent ? 'Opponent' : 'You'}
            </span>
            {isActiveTurn && (isGameActive || isPendingCollection) && (
              <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                {isPendingCollection ? 'Match Pending' : 'Turn'}
              </span>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
            {player.connected ? (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Wifi className="h-3.5 w-3.5" /> Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-rose-400">
                <WifiOff className="h-3.5 w-3.5" /> Disconnected
              </span>
            )}
            <span className="text-slate-600">•</span>
            {micOn ? (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isSpeaking ? 'text-emerald-300' : 'text-emerald-400/90'
                }`}
              >
                <Mic
                  className={`h-3.5 w-3.5 ${isSpeaking ? 'animate-pulse' : ''}`}
                />
                {isSpeaking ? 'Speaking' : 'Mic On'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <MicOff className="h-3.5 w-3.5" /> Mic Off
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Compact Stat Cards: Total, Lost, Earned, Remaining Pack */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 rounded-xl border border-indigo-400/25 bg-slate-950/80 px-2.5 py-1.5">
          <Layers className="hidden h-3.5 w-3.5 text-indigo-300 sm:block" />
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Total
            </div>
            <div className="text-xs font-black text-white sm:text-sm">
              {player.totalCount}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-950/40 px-2.5 py-1.5">
          <TrendingDown className="hidden h-3.5 w-3.5 text-rose-400 sm:block" />
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-rose-200/80">
              Lost
            </div>
            <div className="text-xs font-black text-rose-200 sm:text-sm">
              {player.lostCount}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-950/40 px-2.5 py-1.5">
          <Trophy className="hidden h-3.5 w-3.5 text-emerald-400 sm:block" />
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
              Earned
            </div>
            <div className="text-xs font-black text-emerald-200 sm:text-sm">
              {player.earnedCount}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-950/35 px-2.5 py-1.5">
          <Package className="hidden h-3.5 w-3.5 text-amber-300 sm:block" />
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-amber-200/80">
              Pack
            </div>
            <div className="text-xs font-black text-amber-200 sm:text-sm">
              {player.remainingPackCount}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
