import type { CSSProperties } from 'react';
import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { SharedBenchCardView } from '../types/game';
import { GreetingCardView } from './GreetingCardView';

interface SharedCardStackProps {
  cards: SharedBenchCardView[];
  highlightedCardIds?: Set<string>;
}

export function SharedCardStack({
  cards,
  highlightedCardIds,
}: SharedCardStackProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [cards.length]);

  const stackExtra = Math.max(0, cards.length - 1);

  return (
    <div
      className="flex w-full flex-col items-center justify-center"
      aria-label="Shared Central Card Stack"
    >
      <div
        ref={scrollRef}
        className="relative flex max-h-[450px] w-full max-w-[320px] justify-center overflow-x-hidden overflow-y-auto px-4 py-3 sm:max-h-[600px] sm:max-w-[420px]"
      >
        {cards.length === 0 ? (
          <div className="flex h-[368px] w-[264px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-emerald-300/35 bg-black/25 p-6 text-center sm:h-[472px] sm:w-[340px]">
            <Sparkles className="mb-3 h-10 w-10 text-amber-300/65" />
            <p className="text-base font-bold text-emerald-100/85 sm:text-lg">
              Shared Table Pile
            </p>
            <p className="mt-2 text-xs leading-relaxed text-emerald-200/60 sm:text-sm">
              Click NEXT CARD to place the first greeting card onto the table
            </p>
          </div>
        ) : (
          <div
            className="shared-stack-canvas relative shrink-0"
            style={{ '--stack-extra': stackExtra } as CSSProperties}
          >
            {cards.map((card, index) => {
              const isTop = index === cards.length - 1;
              const tiltDeg = isTop ? 0 : index % 2 === 0 ? -1.2 : 1.2;
              const nudgeX = isTop ? 0 : index % 2 === 0 ? -3 : 3;

              return (
                <div
                  key={card.playerCardId}
                  data-player-id={card.playerId}
                  data-player-number={card.playerNumber}
                  data-orientation="0deg"
                  className="shared-stack-card absolute left-0 transition-all duration-200"
                  style={
                    {
                      '--card-idx': index,
                      zIndex: index + 1,
                      transform: `translateX(${nudgeX}px) rotate(${tiltDeg}deg)`,
                    } as CSSProperties
                  }
                >
                  <GreetingCardView
                    card={card}
                    playIndex={index + 1}
                    playerNumber={card.playerNumber}
                    isTopCard={isTop}
                    isMatchedHighlight={highlightedCardIds?.has(card.playerCardId)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
