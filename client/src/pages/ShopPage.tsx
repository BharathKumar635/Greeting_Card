import { ArrowLeft, Coins, Gem, Layers, ShoppingCart, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameShellLayout } from '../components/GameShellLayout';

const PLANNED_PACKS = [
  {
    title: 'Tollywood Legend Pack',
    description: 'Collectible editions of iconic hero greeting cards.',
    accent: 'border-[#315BFF]/55 bg-[#315BFF]/15 text-[#A78BFA]',
  },
  {
    title: 'Heroines Elegance Set',
    description: 'Festive tribute editions featuring signature star cards.',
    accent: 'border-[#853BFF]/55 bg-[#853BFF]/15 text-[#A78BFA]',
  },
  {
    title: 'Animated Icons Bundle',
    description: 'Special celebratory themes for classic animated favorites.',
    accent: 'border-[#A78BFA]/45 bg-[#101B45] text-white',
  },
];

export function ShopPage() {
  const navigate = useNavigate();

  return (
    <GameShellLayout>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#315BFF]/45 bg-[#080D25]/90 px-3 py-2 text-xs font-bold text-white transition hover:border-[#853BFF]"
          >
            <ArrowLeft className="h-4 w-4" />
            Home
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#853BFF]/55 bg-[#35146B]/70 px-3 py-1 text-[11px] font-bold tracking-wider text-[#A78BFA] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Coming Soon
          </span>
        </div>

        <div className="rounded-3xl border border-[#315BFF]/45 bg-[#080D25]/90 p-5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#853BFF]/60 bg-[#35146B]/70 text-[#A78BFA]">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">Card Shop</h1>
              <p className="text-xs text-[#A78BFA]">
                In-game coins, diamonds, and cosmetic card packs will be
                available in a future phase.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-[#853BFF]/40 bg-[#050611]/75 p-3">
              <Coins className="h-5 w-5 text-amber-400" />
              <div>
                <p className="text-[11px] font-semibold text-[#A78BFA]">Coins</p>
                <p className="text-sm font-black text-white">0</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-[#315BFF]/40 bg-[#050611]/75 p-3">
              <Gem className="h-5 w-5 text-[#A78BFA]" />
              <div>
                <p className="text-[11px] font-semibold text-[#A78BFA]">
                  Diamonds
                </p>
                <p className="text-sm font-black text-white">0</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-xs font-bold tracking-wider text-[#A78BFA] uppercase">
            Upcoming Card Themes
          </h2>
          {PLANNED_PACKS.map((pack) => (
            <div
              key={pack.title}
              className="flex items-start justify-between gap-3 rounded-2xl border border-[#315BFF]/30 bg-[#080D25]/85 p-4 backdrop-blur"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${pack.accent}`}
                >
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    {pack.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#A78BFA]/85">
                    {pack.description}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-lg border border-[#315BFF]/40 bg-[#101B45] px-2.5 py-1 text-[10px] font-bold text-[#A78BFA] uppercase">
                Soon
              </span>
            </div>
          ))}
        </div>
      </div>
    </GameShellLayout>
  );
}
