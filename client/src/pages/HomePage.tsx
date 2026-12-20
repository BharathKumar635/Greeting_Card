import { useEffect, useState } from 'react';
import { ChevronRight, Globe2, Sparkles, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';
import { GreetingCardCarousel } from '../components/GreetingCardCarousel';
import { HeroBanner } from '../components/HeroBanner';
import { PlayWithFriendsModal } from '../components/PlayWithFriendsModal';
import { TopProfileHeader } from '../components/TopProfileHeader';
import {
  HERO_GREETING_CARDS,
  ShowcaseCardItem,
} from '../data/cardCatalog';
import { FEATURE_ARTWORK_PATHS } from '../data/mediaAssets';
import { getCardsApi } from '../services/api';
import { useAuth } from '../store/authStore';
import { CardCategoryType } from '../types/game';
import { getSavedTableName } from '../utils/playerProfile';

const CATEGORY_LABELS: Record<CardCategoryType, string> = {
  TOLLYWOOD_HERO: 'Tollywood Hero',
  TOLLYWOOD_HEROINE: 'Tollywood Heroine',
  ANIMATED_CHARACTER: 'Animated Star',
};

export function HomePage() {
  const navigate = useNavigate();
  const { user, accountProfile, refreshAccount } = useAuth();

  const [isFriendsModalOpen, setIsFriendsModalOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<ShowcaseCardItem | null>(
    null
  );
  const [carouselCards, setCarouselCards] =
    useState<ShowcaseCardItem[]>(HERO_GREETING_CARDS);

  useEffect(() => {
    let isMounted = true;
    getCardsApi()
      .then((dbCards) => {
        if (!isMounted || dbCards.length === 0) return;
        setCarouselCards(
          dbCards.map((c) => ({
            characterId: c.characterId,
            characterName: c.characterName,
            subtitle: CATEGORY_LABELS[c.category],
            category: c.category,
            categoryLabel: CATEGORY_LABELS[c.category],
            tagline: c.tagline,
            imageUrl: c.imageUrl,
          }))
        );
      })
      .catch(() => {
        // Keep initial showcase cards if request fails
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    void refreshAccount();
  }, [refreshAccount]);

  const savedTableName = getSavedTableName(user?.id) ?? undefined;

  return (
    <GameShellLayout fullWidth>
      {/* Independent Upper HUD Controls */}
      {user && (
        <TopProfileHeader
          user={user}
          displayName={savedTableName}
          coins={accountProfile?.wallet.coins ?? 0}
          diamonds={accountProfile?.wallet.diamonds ?? 0}
          level={accountProfile?.stats.level ?? 1}
        />
      )}

      {/* Main Dark Space Lobby */}
      <main className="relative flex flex-1 flex-col justify-start pt-1">
        {/* Cinematic HERO GREETING CARDS Heading Above the Astronaut */}
        <div className="relative z-20 mx-auto mb-1 flex w-[90%] max-w-2xl flex-col items-center text-center select-none sm:mb-2">
          <h1 className="flex flex-col items-center leading-none">
            <span className="lobby-title-electric text-[34px] font-black tracking-[0.12em] uppercase sm:text-[48px] lg:text-[56px]">
              HERO
            </span>
            <span className="lobby-subtitle-chrome -mt-0.5 text-[15px] font-extrabold tracking-[0.26em] uppercase sm:text-[20px] lg:text-[23px]">
              GREETING CARDS
            </span>
          </h1>

          <div
            aria-hidden="true"
            className="mt-2 h-px w-44 bg-gradient-to-r from-transparent via-white/70 to-transparent shadow-[0_0_12px_rgba(255,255,255,0.45)] sm:w-64"
          />
        </div>

        {/* Dominant 90%-Width 3D Orbit Carousel Around Astronaut & Lunar Surface */}
        <GreetingCardCarousel
          cards={carouselCards}
          centerContent={<HeroBanner />}
          onSelectCard={(card) => setSelectedCard(card)}
        />

        {/* Two Main Feature Panels Centered Exactly in the Middle Between TFI Banisa & Lower Navbar */}
        <div className="relative z-20 flex flex-1 items-center justify-center py-4">
          <section
            aria-label="Lobby Game Modes"
            className="mx-auto grid w-[90%] max-w-3xl grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4"
          >
            {/* 1. Play with Friends */}
            <button
              type="button"
              onClick={() => setIsFriendsModalOpen(true)}
              className="group relative flex min-h-[118px] flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-zinc-900/90 via-black/92 to-zinc-950/95 p-3 text-left shadow-[0_14px_34px_rgba(0,0,0,0.88)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-white/50 hover:shadow-[0_16px_38px_rgba(255,255,255,0.12)] active:scale-[0.98] sm:min-h-[138px] sm:p-4"
            >
              <img
                src={FEATURE_ARTWORK_PATHS.playFriends}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 grayscale transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent"
              />

              <div className="relative z-10 flex w-full items-center justify-end gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black shadow-md transition group-hover:scale-110 sm:h-8 sm:w-8">
                  <ChevronRight className="h-4 w-4 stroke-[2.75]" />
                </span>
              </div>

              <div className="relative z-10 mt-3 w-full">
                <h2 className="text-[13px] leading-tight font-black text-white sm:text-base">
                  Play with Friends
                </h2>
                <p className="mt-0.5 text-[11px] font-medium text-zinc-400">
                  Create or Join Room
                </p>
              </div>
            </button>

            {/* 2. Online Battle */}
            <button
              type="button"
              onClick={() => navigate('/online-battle')}
              className="group relative flex min-h-[118px] flex-col justify-between overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-zinc-950/95 via-black/92 to-zinc-900/90 p-3 text-left shadow-[0_14px_34px_rgba(0,0,0,0.88)] backdrop-blur-md transition duration-300 hover:-translate-y-0.5 hover:border-white/50 hover:shadow-[0_16px_38px_rgba(255,255,255,0.12)] active:scale-[0.98] sm:min-h-[138px] sm:p-4"
            >
              <img
                src={FEATURE_ARTWORK_PATHS.onlineBattle}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 grayscale transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/75 to-transparent"
              />

              <div className="relative z-10 flex w-full items-center justify-end gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25 bg-zinc-900 text-white shadow-md transition group-hover:scale-110 group-hover:bg-white group-hover:text-black sm:h-8 sm:w-8">
                  <Globe2 className="h-4 w-4" />
                </span>
              </div>

              <div className="relative z-10 mt-3 w-full">
                <h2 className="text-[13px] leading-tight font-black text-white sm:text-base">
                  Online Battle
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>Global Matchmaking</span>
                </p>
              </div>
            </button>
          </section>
        </div>
      </main>

      {/* Play with Friends Modal (Create Room & Join Room) */}
      <PlayWithFriendsModal
        isOpen={isFriendsModalOpen}
        onClose={() => setIsFriendsModalOpen(false)}
      />

      {/* Focused Card Preview Modal */}
      {selectedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedCard.characterName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 px-4 backdrop-blur-md"
          onClick={() => setSelectedCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-match-pop relative w-full max-w-xs overflow-hidden rounded-3xl border border-white/25 bg-zinc-950 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.95)]"
          >
            <button
              type="button"
              onClick={() => setSelectedCard(null)}
              aria-label="Close card preview"
              className="absolute top-3 right-3 z-10 rounded-full border border-white/25 bg-black/85 p-1.5 text-white hover:bg-white hover:text-black"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="overflow-hidden rounded-2xl border border-white/15 bg-black">
              <img
                src={selectedCard.imageUrl}
                alt={selectedCard.characterName}
                className="h-52 w-full object-cover"
              />
            </div>

            <div className="mt-3 text-center">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-zinc-200 uppercase">
                <Sparkles className="h-3 w-3" />
                {selectedCard.categoryLabel}
              </span>
              <h3 className="mt-2 text-xl font-black text-white">
                {selectedCard.characterName}
              </h3>
              <p className="mt-1 text-xs font-medium text-zinc-400">
                &ldquo;{selectedCard.tagline}&rdquo;
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedCard(null);
                  setIsFriendsModalOpen(true);
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-black text-black shadow-lg transition hover:bg-zinc-200"
              >
                <Users className="h-4 w-4" />
                Play with Friends
              </button>
            </div>
          </div>
        </div>
      )}
    </GameShellLayout>
  );
}
