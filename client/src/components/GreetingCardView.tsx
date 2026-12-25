import { BenchCardView } from '../types/game';

interface GreetingCardViewProps {
  card: BenchCardView;
  playIndex: number;
  playerNumber: 1 | 2;
  isTopCard?: boolean;
  isMatchedHighlight?: boolean;
}

export function GreetingCardView({
  card,
  playIndex,
  playerNumber,
  isTopCard = false,
  isMatchedHighlight = false,
}: GreetingCardViewProps) {
  const isPlayer1 = playerNumber === 1;

  return (
    <div
      className={`animate-card-enter arena-card-dimensions relative flex shrink-0 flex-col overflow-hidden rounded-3xl border-2 bg-[#050507] shadow-[0_22px_48px_rgba(0,0,0,0.88)] transition-all ${
        isMatchedHighlight
          ? 'border-amber-300 ring-2 ring-amber-400 shadow-amber-500/40'
          : isTopCard
            ? isPlayer1
              ? 'border-white/85 ring-1 ring-white/35'
              : 'border-zinc-300/85 ring-1 ring-zinc-300/30'
            : 'border-white/15'
      }`}
    >
      {/* A. Top Navbar: Position Number | Hero Name | Player Badge */}
      <header className="grid h-11 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-white/15 bg-gradient-to-b from-zinc-900 via-[#0e1017] to-[#08090d] px-4 sm:h-12 sm:px-5">
        <span className="font-mono text-xs font-black text-amber-300 sm:text-sm">
          #{playIndex}
        </span>

        <h3 className="arena-player-heading truncate text-center text-sm font-black tracking-wide uppercase sm:text-base">
          {card.characterName}
        </h3>

        <span
          className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-black uppercase sm:text-xs ${
            isPlayer1
              ? 'border-amber-400/40 bg-amber-400/20 text-amber-200'
              : 'border-sky-400/40 bg-sky-400/20 text-sky-200'
          }`}
        >
          P{playerNumber}
        </span>
      </header>

      {/* B. Full Hero Image (fills remaining card cleanly, uncropped, identical frame for all cards) */}
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-[#050507] p-1">
        <img
          src={card.imageUrl}
          alt={card.characterName}
          className="h-full w-full object-contain object-center"
          draggable={false}
        />
      </div>
    </div>
  );
}
