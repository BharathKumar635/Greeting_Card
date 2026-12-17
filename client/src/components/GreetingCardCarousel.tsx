import React, { useState } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import { HERO_GREETING_CARDS, ShowcaseCardItem } from '../data/cardCatalog';
import { EARTH_HORIZON_IMAGE } from '../data/mediaAssets';
import './GreetingCardCarousel.css';

interface GreetingCardCarouselProps {
  cards?: ShowcaseCardItem[];
  centerContent?: React.ReactNode;
  durationSeconds?: number;
  onSelectCard?: (card: ShowcaseCardItem) => void;
}

export function GreetingCardCarousel({
  cards = HERO_GREETING_CARDS,
  centerContent,
  durationSeconds = 22,
  onSelectCard,
}: GreetingCardCarouselProps) {
  const [highlightedCardId, setHighlightedCardId] = useState<string | null>(
    null
  );

  const total = cards.length;
  if (total === 0) {
    return null;
  }

  const highlightedCard =
    cards.find((c) => c.characterId === highlightedCardId) ?? null;

  const handleCardActivate = (card: ShowcaseCardItem) => {
    if (highlightedCardId === card.characterId) {
      onSelectCard?.(card);
      return;
    }
    setHighlightedCardId(card.characterId);
  };

  return (
    <section
      aria-label="Full-Width 3D Orbit Greeting Cards Carousel"
      className="relative mx-auto w-[90%] max-w-[1440px] select-none"
    >
      {/* Glowing Real Planet Earth Horizon Visible Beneath Boy's Legs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 flex justify-center overflow-hidden"
      >
        <div className="relative h-[160px] w-full max-w-[920px] sm:h-[208px] lg:h-[246px]">
          <img
            src={EARTH_HORIZON_IMAGE}
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-top brightness-110 contrast-105 drop-shadow-[0_-12px_34px_rgba(56,189,248,0.5)]"
            style={{
              maskImage:
                'radial-gradient(ellipse 76% 96% at 50% 90%, black 56%, transparent 92%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 76% 96% at 50% 90%, black 56%, transparent 92%)',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        </div>
      </div>

      {/* 3D Perspective Orbit Stage */}
      <div
        style={{ '--time': `${durationSeconds}s` } as React.CSSProperties}
        className="orbit-stage relative z-10 mx-auto h-[310px] w-full sm:h-[385px] lg:h-[450px] xl:h-[485px]"
      >
        <div className="orbit-world">
          {/* Stationary Central Boy Floating Above Glowing Earth */}
          {centerContent && (
            <div className="orbit-center-astronaut">{centerContent}</div>
          )}

          {/* Individual Cards Orbiting Strictly Across Chest-to-Legs */}
          <div className="orbit-scene">
            {cards.map((card, index) => {
              const delaySeconds = Number(
                ((index * durationSeconds) / total).toFixed(2)
              );
              const isHighlighted = highlightedCardId === card.characterId;

              return (
                <button
                  key={card.characterId}
                  type="button"
                  aria-label={`${card.characterName} — ${card.categoryLabel}`}
                  onClick={() => handleCardActivate(card)}
                  style={
                    { '--delay': `${delaySeconds}s` } as React.CSSProperties
                  }
                  className={`orbit cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                    isHighlighted ? 'orbit-card-highlighted' : ''
                  }`}
                >
                  {/* Separate Transform-Safe Wrapper for Hover / Tap Enlargement */}
                  <div className="orbit-card-scaler">
                    {/* Card Front Face */}
                    <div className="orbit-card-face flex flex-col border border-white/25 bg-zinc-950 shadow-[0_16px_38px_rgba(0,0,0,0.85)]">
                      <img
                        src={card.imageUrl}
                        alt={card.characterName}
                        decoding="async"
                        draggable={false}
                        className="orbit-card-img flex-1"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/60 to-transparent px-1 pt-3 pb-1 text-center">
                        <span className="block truncate text-[8.5px] font-bold tracking-normal text-white uppercase sm:text-[10.5px]">
                          {card.characterName}
                        </span>
                      </div>
                    </div>

                    {/* Card Back Face */}
                    <div
                      aria-hidden="true"
                      className="orbit-card-back flex flex-col items-center justify-center border border-white/20 bg-gradient-to-b from-zinc-900 via-black to-zinc-950 p-2 shadow-inner"
                    >
                      <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-white/15 bg-black/50">
                        <Sparkles className="h-4 w-4 text-zinc-400 sm:h-5 sm:w-5" />
                        <span className="mt-1 text-[7px] font-bold tracking-[0.18em] text-zinc-400 uppercase sm:text-[8px]">
                          HERO CARD
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* "TFI Banisa" Display Directly Below Boy Matching HERO GREETING CARDS Chrome Theme & Font */}
      <div className="relative z-20 -mt-2 flex flex-col items-center justify-center sm:-mt-3">
        <div className="flex flex-col items-center rounded-2xl border border-white/35 bg-gradient-to-b from-zinc-900/90 to-black/92 px-6 py-2 shadow-[0_14px_34px_rgba(0,0,0,0.9),0_0_22px_rgba(255,255,255,0.16)] backdrop-blur-md sm:px-8 sm:py-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="h-px w-4 bg-gradient-to-r from-transparent to-zinc-300 sm:w-7" />
            <span className="lobby-title-electric text-[19px] font-black tracking-[0.2em] uppercase sm:text-[24px] lg:text-[28px]">
              TFI Banisa
            </span>
            <span className="h-px w-4 bg-gradient-to-l from-transparent to-zinc-300 sm:w-7" />
          </div>
          <div
            aria-hidden="true"
            className="mt-1 h-px w-28 bg-gradient-to-r from-transparent via-white/70 to-transparent shadow-[0_0_10px_rgba(255,255,255,0.4)] sm:w-44"
          />
        </div>
      </div>

      {/* Tap / Highlight Preview Pill */}
      {highlightedCard && (
        <div className="relative z-20 mt-2 flex justify-center">
          <div className="flex items-center gap-2.5 rounded-full border border-white/20 bg-zinc-950/90 py-1 pr-1.5 pl-3.5 text-xs shadow-xl backdrop-blur-md">
            <span className="font-bold text-white">
              {highlightedCard.characterName}
            </span>
            <span className="text-zinc-400">
              {highlightedCard.categoryLabel}
            </span>
            <button
              type="button"
              onClick={() => onSelectCard?.(highlightedCard)}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-black transition hover:bg-zinc-200"
            >
              <Eye className="h-3 w-3" />
              Preview
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
