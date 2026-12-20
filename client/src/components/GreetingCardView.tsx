import { BenchCardView, CardCategoryType } from '../types/game';

interface GreetingCardViewProps {
  card: BenchCardView;
  playIndex: number;
  playerNumber: 1 | 2;
  isTopCard?: boolean;
  isMatchedHighlight?: boolean;
}

const CATEGORY_META: Record<
  CardCategoryType,
  { label: string; badgeClass: string; headerBg: string }
> = {
  TOLLYWOOD_HERO: {
    label: 'Tollywood Hero',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
    headerBg: 'from-amber-950/95 to-slate-900',
  },
  TOLLYWOOD_HEROINE: {
    label: 'Tollywood Heroine',
    badgeClass: 'bg-pink-500/25 text-pink-200 border-pink-400/50',
    headerBg: 'from-pink-950/95 to-slate-900',
  },
  ANIMATED_CHARACTER: {
    label: 'Animated Star',
    badgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
    headerBg: 'from-sky-950/95 to-slate-900',
  },
};

export function GreetingCardView({
  card,
  playIndex,
  playerNumber,
  isTopCard = false,
  isMatchedHighlight = false,
}: GreetingCardViewProps) {
  const categoryMeta = CATEGORY_META[card.category];
  const isPlayer1 = playerNumber === 1;

  return (
    <div
      className={`animate-card-enter arena-card-dimensions relative flex flex-col overflow-hidden rounded-3xl border-2 bg-[#090a0f] shadow-[0_22px_48px_rgba(0,0,0,0.88)] transition-all ${
        isMatchedHighlight
          ? 'border-amber-300 ring-2 ring-amber-400 shadow-amber-500/40'
          : isTopCard
            ? isPlayer1
              ? 'border-white/85 ring-1 ring-white/40'
              : 'border-zinc-300/85 ring-1 ring-zinc-300/35'
            : 'border-white/15'
      }`}
    >
      {/* Top Peek Strip (stays visible beneath later cards) */}
      <div
        className={`flex h-11 shrink-0 items-center justify-between bg-gradient-to-r ${categoryMeta.headerBg} border-b border-white/15 px-4 sm:h-12 sm:px-5`}
      >
        <span className="font-mono text-xs font-black text-amber-300 sm:text-sm">
          #{playIndex}
        </span>
        <span className="truncate px-2 text-sm font-extrabold text-white sm:text-base">
          {card.characterName}
        </span>
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-black uppercase sm:text-xs ${
            isPlayer1
              ? 'bg-amber-400/25 text-amber-200'
              : 'bg-sky-400/25 text-sky-200'
          }`}
        >
          P{playerNumber}
        </span>
      </div>

      {/* Character Artwork (scales proportionally with full available card height) */}
      <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-black">
        <img
          src={card.imageUrl}
          alt={card.characterName}
          className="h-full w-full object-cover object-top"
          draggable={false}
        />
        <span
          className={`absolute bottom-3 left-3 rounded-full border px-3 py-1 text-xs font-bold backdrop-blur-sm ${categoryMeta.badgeClass}`}
        >
          {categoryMeta.label}
        </span>
      </div>

      {/* Card Body & Greeting Message */}
      <div className="flex shrink-0 flex-col justify-between bg-gradient-to-b from-zinc-900/95 to-black px-4 py-3 text-center sm:px-5 sm:py-3.5">
        <div>
          <h4 className="arena-player-heading truncate text-lg font-black tracking-wide uppercase sm:text-xl">
            {card.characterName}
          </h4>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed font-medium text-zinc-200 sm:text-sm">
            {card.tagline}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] font-semibold tracking-wider text-zinc-400 uppercase sm:text-xs">
          <span>{card.cardCode}</span>
          {isTopCard && <span className="text-white">Latest Card</span>}
        </div>
      </div>
    </div>
  );
}
