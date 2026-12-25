import type { CSSProperties } from 'react';
import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { SharedBenchCardView } from '../types/game';
import { GreetingCardView } from './GreetingCardView';

interface SharedCardStackProps {
  cards: SharedBenchCardView[];
  highlightedCardIds?: Set<string>;
  isArranged?: boolean;
}

export function SharedCardStack({
  cards,
  highlightedCardIds,
  isArranged = false,
}: SharedCardStackProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [cards.length, isArranged]);

  const stackExtra = Math.max(0, cards.length - 1);
  const stackStep = isArranged ? '16px' : '26px';

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col items-center justify-center"
      aria-label="Shared Central Card Stack"
    >
      <div
        ref={scrollRef}
        className="relative flex max-h-full w-full max-w-[540px] justify-center overflow-x-hidden overflow-y-auto px-2 py-1"
      >
        {cards.length === 0 ? (
          <div className="arena-card-dimensions flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/20 bg-black/45 p-6 text-center backdrop-blur-sm">
            <Sparkles className="mb-3 h-10 w-10 text-zinc-300/75" />
            <p className="arena-player-heading text-base font-black tracking-wider uppercase sm:text-lg">
              Shared Card Arena
            </p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
              Tap your stacked card deck below to play the first greeting card
            </p>
          </div>
        ) : (
          <div
            className="shared-stack-canvas relative shrink-0"
            style={
              {
                '--stack-extra': stackExtra,
                '--stack-step': stackStep,
              } as CSSProperties
            }
          >
            {cards.map((card, index) => {
              const isTop = index === cards.length - 1;
              const tiltDeg =
                isArranged || isTop ? 0 : index % 2 === 0 ? -1.4 : 1.4;
              const nudgeX =
                isArranged || isTop ? 0 : index % 2 === 0 ? -4 : 4;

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
