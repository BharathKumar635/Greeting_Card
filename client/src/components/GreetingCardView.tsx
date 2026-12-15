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
      className={`animate-card-enter relative flex h-[368px] w-[264px] flex-col overflow-hidden rounded-3xl border-2 bg-slate-900 shadow-[0_18px_40px_rgba(0,0,0,0.75)] transition-all sm:h-[472px] sm:w-[340px] ${
        isMatchedHighlight
          ? 'border-amber-300 ring-2 ring-amber-400 shadow-amber-500/40'
          : isTopCard
            ? isPlayer1
              ? 'border-amber-400/90 ring-1 ring-amber-300/40'
              : 'border-sky-400/90 ring-1 ring-sky-300/40'
            : 'border-slate-600/85'
      }`}
    >
      {/* Top Peek Strip (stays visible beneath later cards) */}
      <div
        className={`flex h-10 shrink-0 items-center justify-between bg-gradient-to-r ${categoryMeta.headerBg} border-b border-white/15 px-3.5 sm:h-11 sm:px-4`}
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

      {/* Character Artwork */}
      <div className="relative h-[200px] w-full shrink-0 overflow-hidden bg-slate-950 sm:h-[268px]">
        <img
          src={card.imageUrl}
          alt={card.characterName}
          className="h-full w-full object-cover"
          draggable={false}
        />
        <span
          className={`absolute bottom-2.5 left-2.5 rounded-full border px-3 py-1 text-xs font-bold backdrop-blur-sm ${categoryMeta.badgeClass}`}
        >
          {categoryMeta.label}
        </span>
      </div>

      {/* Card Body & Greeting Message */}
      <div className="flex flex-1 flex-col justify-between bg-gradient-to-b from-slate-900 to-slate-950 p-3.5 text-center sm:p-4">
        <div>
          <h4 className="truncate text-lg font-black text-amber-100 sm:text-xl">
            {card.characterName}
          </h4>
          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed font-medium text-slate-200 sm:text-sm">
            {card.tagline}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase sm:text-xs">
          <span>{card.cardCode}</span>
          {isTopCard && (
            <span className={isPlayer1 ? 'text-amber-300' : 'text-sky-300'}>
              Latest Card
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
