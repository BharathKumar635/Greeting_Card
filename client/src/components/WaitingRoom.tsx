import { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AuthoritativeGameState } from '../types/game';
import { PlayerVoiceState } from '../types/voice';

interface WaitingRoomProps {
  gameState: AuthoritativeGameState;
  currentPlayerNumber?: 1 | 2;
  playerVoiceMap?: Record<string, PlayerVoiceState>;
}

export function WaitingRoom({
  gameState,
  currentPlayerNumber,
  playerVoiceMap = {},
}: WaitingRoomProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(gameState.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const player1 = gameState.players.find((p) => p.playerNumber === 1);
  const player2 = gameState.players.find((p) => p.playerNumber === 2);
  const p1Voice = player1 ? playerVoiceMap[player1.id] : undefined;

  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-slate-800 bg-slate-900/90 p-6 text-center shadow-2xl sm:p-8">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300">
        <Users className="h-7 w-7" />
      </div>

      <h1 className="text-2xl font-extrabold tracking-tight text-white">
        Game Room Lobby
      </h1>
      <p className="mt-2 flex items-center justify-center gap-2 text-sm text-amber-300">
        <Loader2 className="h-4 w-4 animate-spin" />
        Waiting for another player to join...
      </p>

      {/* Room Code Display + Copy Button */}
      <div className="mt-6 rounded-2xl border border-indigo-500/40 bg-slate-950/80 p-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          Share This Room Code
        </p>
        <div className="mt-2 flex items-center justify-center gap-3">
          <span className="font-mono text-4xl font-black tracking-[0.22em] text-amber-300">
            {gameState.roomCode}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-amber-400 hover:bg-slate-700"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Connected Players Checklist */}
      <div className="mt-6 space-y-3 text-left">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
          <span>Players Connected</span>
          <span>{gameState.connectedPlayerCount} / 2</span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-white">
              {player1?.playerName ?? 'Player 1'}
              {currentPlayerNumber === 1 && (
                <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">
                  You
                </span>
              )}
            </p>
            <p className="text-xs text-slate-400">Room Host</p>
          </div>
          <div className="flex items-center gap-3">
            {p1Voice?.micEnabled ? (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  p1Voice.isSpeaking ? 'text-emerald-300' : 'text-emerald-400'
                }`}
              >
                <Mic
                  className={`h-3.5 w-3.5 ${p1Voice.isSpeaking ? 'animate-pulse' : ''}`}
                />
                {p1Voice.isSpeaking ? 'Speaking' : 'Mic On'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <MicOff className="h-3.5 w-3.5" />
              </span>
            )}
            {player1?.connected ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                <Wifi className="h-4 w-4" /> Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                <WifiOff className="h-4 w-4" /> Connecting...
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-700 bg-slate-950/30 px-4 py-3">
          <div>
            <p className="text-sm font-bold text-slate-300">
              {player2?.playerName ?? 'Player 2'}
              {currentPlayerNumber === 2 && (
                <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">
                  You
                </span>
              )}
            </p>
            <p className="text-xs text-slate-500">
              {player2 ? 'Joined' : 'Waiting for opponent...'}
            </p>
          </div>
          {player2 ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Wifi className="h-4 w-4" /> Connected
            </span>
          ) : (
            <span className="text-xs font-medium text-amber-400/80">
              Open Slot
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
