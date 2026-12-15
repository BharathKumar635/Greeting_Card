import { Hand, Loader2, Sparkles, Trophy } from 'lucide-react';
import { PendingMatchView } from '../types/game';

interface MatchFoundModalProps {
  pendingMatch: PendingMatchView;
  currentPlayerId?: string;
  isCollecting: boolean;
  onConfirmGet: () => void;
}

export function MatchFoundModal({
  pendingMatch,
  currentPlayerId,
  isCollecting,
  onConfirmGet,
}: MatchFoundModalProps) {
  const isWinner = currentPlayerId === pendingMatch.winnerPlayerId;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-found-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-match-pop w-full max-w-md rounded-3xl border-2 border-amber-400/80 bg-gradient-to-b from-slate-900 via-slate-900 to-indigo-950 p-6 text-center shadow-2xl shadow-amber-500/25">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-400/20 text-amber-300">
          <Trophy className="h-8 w-8" />
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-200">
          <Sparkles className="h-3.5 w-3.5" />
          Character Match
        </div>

        <h2
          id="match-found-heading"
          className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl"
        >
          MATCH FOUND!
        </h2>

        <p className="mt-2 text-sm text-slate-200">
          <strong className="text-amber-300">{pendingMatch.winnerName}</strong>{' '}
          &amp;{' '}
          <strong className="text-rose-200">{pendingMatch.loserName}</strong>{' '}
          matched{' '}
          <strong className="text-white">{pendingMatch.characterName}</strong>!
        </p>

        {/* Matched Cards Preview */}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-slate-950/75 p-3">
          <div className="flex flex-col items-center">
            <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
              {pendingMatch.loserName}&apos;s Card
            </span>
            {pendingMatch.opponentCard && (
              <img
                src={pendingMatch.opponentCard.imageUrl}
                alt={pendingMatch.opponentCard.characterName}
                className="h-20 w-28 rounded-xl border border-rose-400/50 object-cover"
              />
            )}
          </div>

          <div className="flex flex-col items-center">
            <span className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              {pendingMatch.winnerName}&apos;s Card
            </span>
            {pendingMatch.actorCard && (
              <img
                src={pendingMatch.actorCard.imageUrl}
                alt={pendingMatch.actorCard.characterName}
                className="h-20 w-28 rounded-xl border border-emerald-400/50 object-cover"
              />
            )}
          </div>
        </div>

        {/* Winner & Collection Summary */}
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Round Winner
          </div>
          <div className="text-lg font-black text-white">
            {pendingMatch.winnerName}
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Earns <strong>{pendingMatch.opponentPileCount}</strong>{' '}
            {pendingMatch.opponentPileCount === 1 ? 'card' : 'cards'} from{' '}
            {pendingMatch.loserName}&apos;s pile &amp; returns{' '}
            <strong>{pendingMatch.winnerPileCount}</strong> own{' '}
            {pendingMatch.winnerPileCount === 1 ? 'card' : 'cards'} to pack.
          </p>
        </div>

        {/* GET Action Button (Active ONLY for Winner) */}
        <div className="mt-5">
          <button
            type="button"
            onClick={isWinner && !isCollecting ? onConfirmGet : undefined}
            disabled={!isWinner || isCollecting}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-black tracking-wider uppercase transition-all ${
              isWinner
                ? 'cursor-pointer bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 text-slate-950 shadow-lg shadow-emerald-500/30 hover:brightness-110 active:scale-[0.98]'
                : 'cursor-not-allowed border border-slate-700 bg-slate-800/80 text-slate-400'
            }`}
          >
            {isCollecting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Collecting...
              </>
            ) : (
              <>
                <Hand className="h-5 w-5" />
                GET
              </>
            )}
          </button>

          <p className="mt-2 text-xs text-slate-400">
            {isWinner
              ? 'Click GET to collect the cards and continue the game.'
              : `Waiting for ${pendingMatch.winnerName} to click GET...`}
          </p>
        </div>
      </div>
    </div>
  );
}
