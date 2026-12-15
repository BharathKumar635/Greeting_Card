import { CheckCircle2, Sparkles } from 'lucide-react';
import { LastMatchEventView } from '../types/game';

interface MatchNotificationProps {
  match: LastMatchEventView;
}

export function MatchNotification({ match }: MatchNotificationProps) {
  return (
    <div className="animate-collect-sweep flex items-center gap-3 rounded-2xl border border-emerald-400/70 bg-gradient-to-r from-emerald-500/25 via-teal-500/20 to-indigo-500/25 px-4 py-3 shadow-lg shadow-emerald-500/20">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300">
        <CheckCircle2 className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" />
          Cards Collected!
        </div>
        <p className="text-xs font-bold text-white sm:text-sm">
          {match.winnerName} earned{' '}
          <span className="text-emerald-200">
            {match.collectedCardsAwarded}
          </span>{' '}
          opponent card{match.collectedCardsAwarded === 1 ? '' : 's'} &amp;
          returned{' '}
          <span className="text-amber-200">
            {match.returnedOwnCardsCount}
          </span>{' '}
          own card{match.returnedOwnCardsCount === 1 ? '' : 's'} to pack.
        </p>
      </div>
    </div>
  );
}
